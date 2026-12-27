/**
 * Island-wide OSINT & Phase 0 Deterministic Sync Engine (Pure Node.js 22 ESM)
 * Fetches live Open-Meteo Weather & Marine + NOAA AviationWeather METAR/TAF
 * for all 8 North & Hengchun tactical sites, runs Hard-Gate Veto + 30-day IQR
 * anomaly detection + Rolling-Window Effect detection + 2D Risk Matrix,
 * and writes web/public/data/osint_snapshot.json.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OSINT_DATA_DIR = path.join(ROOT_DIR, 'data', 'osint');
const OUTPUT_PATH = path.join(ROOT_DIR, 'web', 'public', 'data', 'osint_snapshot.json');

const WMO_WEATHER_ZH = {
  0: '晴朗',
  1: '大致晴朗',
  2: '局部多雲',
  3: '陰天',
  45: '霧',
  48: '沉積霧',
  51: '微毛毛雨',
  53: '毛毛雨',
  55: '強毛毛雨',
  61: '小雨',
  63: '中雨',
  65: '大雨',
  80: '短暫陣雨',
  81: '陣雨',
  82: '強陣雨',
  95: '雷雨'
};

function getTaipeiParts(date = new Date()) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const map = Object.fromEntries(fmt.formatToParts(date).map((p) => [p.type, p.value]));
  const hour = Number(map.hour === '24' ? '0' : map.hour);
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: map.minute,
    second: map.second,
    iso: `${map.year}-${map.month}-${map.day}T${String(hour).padStart(2, '0')}:${map.minute}:${map.second}+08:00`,
    cutoffLabel: `${map.year}-${map.month}-${map.day} ${String(hour).padStart(2, '0')}:${map.minute} UTC+8`,
    baseHourPrefix: `${map.year}-${map.month}-${map.day}T${String(Math.floor(hour / 3) * 3).padStart(2, '0')}:00`
  };
}

function safeNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(v, lo = 0, hi = 100) {
  return Math.max(lo, Math.min(hi, v));
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

async function fetchJson(url, timeoutMs = 15000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'TaiwanOSINTWarRoom/2.0 (Public-Data-Research)',
        Accept: 'application/json'
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function checkCwaStatus() {
  const apiKey = (process.env.CWA_API_KEY || '').trim();
  if (!apiKey) {
    return {
      configured: false,
      active: false,
      note: '本機未設 CWA_API_KEY，全區統一採用 Open-Meteo（氣象／海象）＋ NOAA AviationWeather（METAR/TAF）；GitHub Actions 排程將共用既有機密設定。'
    };
  }
  try {
    const url = `https://opendata.cwa.gov.tw/api/v1/rest/datastore/F-C0032-001?Authorization=${encodeURIComponent(apiKey)}&limit=1`;
    const data = await fetchJson(url, 10000);
    const ok = String(data?.success || '').toLowerCase() === 'true';
    return {
      configured: true,
      active: ok,
      note: ok
        ? '已偵測並驗證共用 CWA_API_KEY（桃竹 3D 戰情室採 CWA 實測，全區 48h 同步矩陣採 Open-Meteo＋NOAA 統一口徑）。'
        : 'CWA OpenData 驗證異常，全區 48h 矩陣維持 Open-Meteo 統一即時來源。'
    };
  } catch (err) {
    return {
      configured: true,
      active: false,
      note: `CWA OpenData 檢測逾時（${err.message}），全區 48h 矩陣維持 Open-Meteo 統一即時來源。`
    };
  }
}

async function fetchWeather(lat, lon) {
  const qs = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: [
      'temperature_2m',
      'precipitation',
      'weather_code',
      'cloud_cover_low',
      'visibility',
      'wind_speed_10m',
      'wind_gusts_10m',
      'wind_direction_10m'
    ].join(','),
    wind_speed_unit: 'ms',
    forecast_days: '3',
    timezone: 'Asia/Taipei'
  });
  return fetchJson(`https://api.open-meteo.com/v1/forecast?${qs}`);
}

async function fetchMarine(lat, lon) {
  const qs = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    hourly: ['wave_height', 'wave_period', 'swell_wave_height', 'sea_level_height_msl'].join(','),
    forecast_days: '3',
    timezone: 'Asia/Taipei'
  });
  return fetchJson(`https://marine-api.open-meteo.com/v1/marine?${qs}`);
}

async function fetchAviation(icaoCodes, fetchedAt) {
  const unique = [...new Set(icaoCodes)].sort();
  const ids = unique.join(',');
  const result = Object.fromEntries(
    unique.map((code) => [
      code,
      {
        icao: code,
        source: 'NOAA AviationWeather.gov (ICAO METAR/TAF)',
        source_tier: 'official_verified',
        fetched_at: fetchedAt,
        metar: null,
        taf: null
      }
    ])
  );

  const [metarRes, tafRes] = await Promise.allSettled([
    fetchJson(`https://aviationweather.gov/api/data/metar?ids=${ids}&format=json`),
    fetchJson(`https://aviationweather.gov/api/data/taf?ids=${ids}&format=json`)
  ]);

  if (metarRes.status === 'fulfilled' && Array.isArray(metarRes.value)) {
    for (const item of metarRes.value) {
      if (result[item.icaoId]) {
        result[item.icaoId].metar = {
          raw: item.rawOb || '',
          report_time: item.reportTime || '',
          temp_c: item.temp ?? null,
          dewp_c: item.dewp ?? null,
          wdir: item.wdir ?? null,
          wspd_kt: item.wspd ?? null,
          wgst_kt: item.wgst ?? null,
          visib: item.visib ?? null,
          flt_cat: item.fltCat ?? null,
          clouds: item.clouds || []
        };
      }
    }
  }

  if (tafRes.status === 'fulfilled' && Array.isArray(tafRes.value)) {
    for (const item of tafRes.value) {
      if (result[item.icaoId]) {
        result[item.icaoId].taf = {
          raw: item.rawTAF || '',
          issue_time: item.issueTime || '',
          valid_from: item.validTimeFrom ?? null,
          valid_to: item.validTimeTo ?? null
        };
      }
    }
  }

  return result;
}

function extractTideExtremes(times, levels) {
  const extremes = [];
  for (let i = 1; i < levels.length - 1; i += 1) {
    if (levels[i] > levels[i - 1] && levels[i] >= levels[i + 1]) {
      extremes.push({ type: '滿潮', time: times[i], height_m: round2(levels[i]) });
    } else if (levels[i] < levels[i - 1] && levels[i] <= levels[i + 1]) {
      extremes.push({ type: '乾潮', time: times[i], height_m: round2(levels[i]) });
    }
  }
  return extremes.slice(0, 8);
}

function evaluateSite48h(site, weatherHourly, marineHourly, aviationInfo, baseHourPrefix) {
  const times = weatherHourly?.time || [];
  let startIdx = times.findIndex((t) => t >= baseHourPrefix);
  if (startIdx < 0) startIdx = 0;
  const endIdx = Math.min(times.length, startIdx + 48);
  const windowTimes = new Set(times.slice(startIdx, endIdx));

  const marineMap = new Map();
  const tideSeries = [];
  const tideTimes = [];
  if (marineHourly?.time) {
    marineHourly.time.forEach((mt, i) => {
      if (windowTimes.has(mt)) {
        const tideV = safeNum(marineHourly.sea_level_height_msl?.[i], 0);
        tideSeries.push(tideV);
        tideTimes.push(mt);
        marineMap.set(mt, {
          wave_height_m: safeNum(marineHourly.wave_height?.[i], 0),
          wave_period_s: safeNum(marineHourly.wave_period?.[i], 0),
          swell_height_m: safeNum(marineHourly.swell_wave_height?.[i], 0),
          tide_msl_m: tideV
        });
      }
    });
  }

  const tideMin = tideSeries.length ? Math.min(...tideSeries) : 0;
  const tideMax = tideSeries.length ? Math.max(...tideSeries) : 1;
  const tideSpan = Math.max(0.05, tideMax - tideMin);

  const slots = [];
  const gates = site.gates;

  for (let offset = 0; offset < endIdx - startIdx; offset += 3) {
    const indices = [];
    for (let k = 0; k < 3; k += 1) {
      if (startIdx + offset + k < endIdx) indices.push(startIdx + offset + k);
    }
    if (!indices.length) break;

    const slotIso = times[indices[0]];
    const mmdd = slotIso.slice(5, 10).replace('-', '/');
    const hhmm = slotIso.slice(11, 16);
    const hour = Number(slotIso.slice(11, 13));
    const isNight = hour >= 19 || hour < 6;

    const temps = indices.map((i) => safeNum(weatherHourly.temperature_2m?.[i], 20));
    const precips = indices.map((i) => safeNum(weatherHourly.precipitation?.[i], 0));
    const lowClouds = indices.map((i) => safeNum(weatherHourly.cloud_cover_low?.[i], 0));
    const vises = indices.map((i) => safeNum(weatherHourly.visibility?.[i], 10000));
    const winds = indices.map((i) => safeNum(weatherHourly.wind_speed_10m?.[i], 0));
    const gusts = indices.map((i) => safeNum(weatherHourly.wind_gusts_10m?.[i], 0));
    const dirs = indices.map((i) => safeNum(weatherHourly.wind_direction_10m?.[i], 0));
    const codes = indices.map((i) => Math.round(safeNum(weatherHourly.weather_code?.[i], 0)));

    const meanTemp = round1(temps.reduce((a, b) => a + b, 0) / temps.length);
    const maxPrecip = round1(Math.max(...precips));
    const maxLowCloud = Math.round(Math.max(...lowClouds));
    const minVis = Math.round(Math.min(...vises));
    const maxWind = round1(Math.max(...winds));
    const maxGust = round1(Math.max(...gusts));
    const meanDir = Math.round(dirs.reduce((a, b) => a + b, 0) / dirs.length);
    const domCode = Math.max(...codes);

    const vetoReasons = [];
    const marginalReasons = [];
    let waveH = null;
    let waveP = null;
    let swellH = null;
    let tideMsl = null;
    let tideRel = null;
    let rawScore = 50;

    if (site.op_type === 'amphibious') {
      const mItems = indices.map((i) => marineMap.get(times[i])).filter(Boolean);
      if (mItems.length) {
        waveH = round2(Math.max(...mItems.map((m) => m.wave_height_m)));
        waveP = round1(mItems.reduce((a, b) => a + b.wave_period_s, 0) / mItems.length);
        swellH = round2(Math.max(...mItems.map((m) => m.swell_height_m)));
        tideMsl = round2(mItems.reduce((a, b) => a + b.tide_msl_m, 0) / mItems.length);
        tideRel = round2((tideMsl - tideMin) / tideSpan);
      } else {
        waveH = 0;
        waveP = 0;
        swellH = 0;
        tideMsl = 0;
        tideRel = 0.5;
      }

      if (waveH >= gates.wave_no_go_m) {
        vetoReasons.push(`浪高 ${waveH.toFixed(2)}m 達兩棲作業安全上限（${gates.wave_no_go_m}m）`);
      }
      if (maxGust >= gates.gust_no_go_ms) {
        vetoReasons.push(`陣風 ${maxGust.toFixed(1)}m/s 達作業安全上限（${gates.gust_no_go_ms}m/s）`);
      }
      if (maxPrecip >= gates.precip_no_go_mm) {
        vetoReasons.push(`強降雨 ${maxPrecip.toFixed(1)}mm/h 達作業安全上限（${gates.precip_no_go_mm}mm/h）`);
      }

      if (!vetoReasons.length) {
        if (waveH >= gates.wave_marginal_m) {
          marginalReasons.push(`浪高 ${waveH.toFixed(2)}m 達警戒區間（≥${gates.wave_marginal_m}m）`);
        }
        if (maxGust >= gates.gust_marginal_ms) {
          marginalReasons.push(`陣風 ${maxGust.toFixed(1)}m/s 偏強（≥${gates.gust_marginal_ms}m/s）`);
        }
        if (tideRel < gates.tide_min_rel) {
          marginalReasons.push(`處於乾潮低水位期（相對潮位 ${Math.round(tideRel * 100)}%）`);
        }
      }

      const seaSub = clamp(100 - (waveH / gates.wave_no_go_m) * 85);
      const windSub = clamp(100 - (maxGust / gates.gust_no_go_ms) * 80);
      const precipSub = clamp(100 - maxPrecip * 10 - (maxLowCloud > 85 ? 10 : 0));
      const tideSub = clamp(40 + tideRel * 60);
      rawScore =
        seaSub * 0.35 +
        windSub * 0.25 +
        precipSub * 0.15 +
        tideSub * 0.15 +
        Number(site.terrain_score) * 0.1;
    } else {
      if (minVis < gates.vis_no_go_m) {
        vetoReasons.push(`能見度 ${minVis}m 低於空降安全下限（${gates.vis_no_go_m}m）`);
      }
      if (maxGust >= gates.gust_no_go_ms) {
        vetoReasons.push(`陣風 ${maxGust.toFixed(1)}m/s 達旋翼／傘降安全上限（${gates.gust_no_go_ms}m/s）`);
      }
      if (maxPrecip >= gates.precip_no_go_mm) {
        vetoReasons.push(`降雨 ${maxPrecip.toFixed(1)}mm/h 達作業安全上限（${gates.precip_no_go_mm}mm/h）`);
      }

      if (!vetoReasons.length) {
        if (minVis < gates.vis_marginal_m) {
          marginalReasons.push(`能見度 ${minVis}m 偏低（<${gates.vis_marginal_m}m）`);
        }
        if (maxGust >= gates.gust_marginal_ms) {
          marginalReasons.push(`側風／陣風 ${maxGust.toFixed(1)}m/s 偏強（≥${gates.gust_marginal_ms}m/s）`);
        }
        if (maxLowCloud >= gates.low_cloud_marginal_pct) {
          marginalReasons.push(
            `${isNight ? '夜間低雲覆蓋' : '低雲覆蓋偏高'} ${maxLowCloud}%（≥${gates.low_cloud_marginal_pct}%）`
          );
        }
      }

      const visSub = clamp((Math.min(minVis, 10000) / 10000) * 100);
      const windSub = clamp(100 - (maxGust / gates.gust_no_go_ms) * 82);
      const precipSub = clamp(100 - maxPrecip * 12);
      const cloudSub = clamp(100 - maxLowCloud * (isNight ? 0.75 : 0.5));
      rawScore =
        visSub * 0.3 +
        windSub * 0.25 +
        precipSub * 0.2 +
        cloudSub * 0.15 +
        Number(site.terrain_score) * 0.1;
    }

    let status;
    let statusLabel;
    let finalScore;
    if (vetoReasons.length) {
      status = 'no_go';
      statusLabel = '不宜（超限）';
      finalScore = Math.round(Math.min(rawScore, 25));
    } else if (marginalReasons.length || rawScore < 62) {
      status = 'marginal';
      statusLabel = '勉可（條件受限）';
      finalScore = Math.round(Math.min(rawScore, 58));
    } else {
      status = 'go';
      statusLabel = '適宜（環境開窗）';
      finalScore = Math.round(clamp(rawScore, 62, 95));
    }

    slots.push({
      time_iso: slotIso,
      label: `${mmdd} ${hhmm}`,
      hour,
      is_night: isNight,
      status,
      status_label: statusLabel,
      index: finalScore,
      veto_triggered: vetoReasons.length > 0,
      veto_reasons: vetoReasons,
      marginal_reasons: marginalReasons,
      metrics: {
        temp_c: meanTemp,
        precip_mm: maxPrecip,
        wind_ms: maxWind,
        gust_ms: maxGust,
        wind_dir_deg: meanDir,
        visibility_m: minVis,
        low_cloud_pct: maxLowCloud,
        weather_label: WMO_WEATHER_ZH[domCode] || `天氣碼 ${domCode}`,
        wave_height_m: waveH,
        wave_period_s: waveP,
        swell_height_m: swellH,
        tide_msl_m: tideMsl,
        tide_rel: tideRel
      }
    });
  }

  const slots24 = slots.slice(0, 8);
  const bestSlot = slots24.reduce((best, cur) => (cur.index > best.index ? cur : best), slots24[0] || slots[0]);

  return {
    id: site.id,
    name: site.name,
    region: site.region,
    region_label: site.region_label,
    op_type: site.op_type,
    op_label: site.op_label,
    lat: site.lat,
    lon: site.lon,
    icao: site.icao,
    linked_beach_id: site.linked_beach_id || null,
    linked_beach_label: site.linked_beach_label || null,
    terrain_note: site.terrain_note,
    gates,
    current: slots[0],
    best_24h_slot: {
      label: bestSlot.label,
      status: bestSlot.status,
      status_label: bestSlot.status_label,
      index: bestSlot.index
    },
    summary_24h: {
      go_slots: slots24.filter((s) => s.status === 'go').length,
      marginal_slots: slots24.filter((s) => s.status === 'marginal').length,
      no_go_slots: slots24.filter((s) => s.status === 'no_go').length,
      veto_slots: slots24.filter((s) => s.veto_triggered).length
    },
    tide_extremes: tideSeries.length ? extractTideExtremes(tideTimes, tideSeries) : [],
    aviation: aviationInfo || null,
    slots,
    provenance: {
      weather_source: 'Open-Meteo Weather API（全臺統一口徑）',
      marine_source: site.op_type === 'amphibious' ? 'Open-Meteo Marine API（浪高＋海面潮位）' : null,
      aviation_source: `NOAA AviationWeather.gov (${site.icao} METAR/TAF)`
    }
  };
}

function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

function iqrStats(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = round1(quantile(sorted, 0.25));
  const median = round1(quantile(sorted, 0.5));
  const q3 = round1(quantile(sorted, 0.75));
  const iqr = round1(q3 - q1);
  return { median, q1, q3, iqr, upper_fence: round1(q3 + 1.5 * iqr) };
}

function analyzeLedger(ledger) {
  const ordered = [...ledger].sort((a, b) => a.date.localeCompare(b.date));
  const recent7 = ordered.slice(-7);
  const prior7 = ordered.slice(-14, -7);
  const recent30 = ordered.slice(-30);

  const agg = (rows) => {
    const n = Math.max(1, rows.length);
    const air = rows.reduce((s, r) => s + r.aircraft, 0);
    const ships = rows.reduce((s, r) => s + r.ships, 0);
    const ov = rows.reduce((s, r) => s + r.official_vessels, 0);
    return {
      days: rows.length,
      aircraft_sum: air,
      aircraft_avg: round1(air / n),
      ships_sum: ships,
      ships_avg: round1(ships / n),
      official_vessels_sum: ov,
      official_vessels_avg: round1(ov / n),
      zero_aircraft_days: rows.filter((r) => r.aircraft === 0).length,
      max_single_day_aircraft: Math.max(0, ...rows.map((r) => r.aircraft))
    };
  };

  const cur7 = agg(recent7);
  const prev7 = agg(prior7);
  const airStats = iqrStats(recent30.map((r) => r.aircraft));
  const shipStats = iqrStats(recent30.map((r) => r.ships));
  const ovStats = iqrStats(recent30.map((r) => r.official_vessels));

  const enriched = ordered.map((row) => ({
    ...row,
    is_aircraft_anomaly: row.aircraft > airStats.upper_fence,
    is_ship_anomaly: row.ships > shipStats.upper_fence
  }));

  const priorPeaks = prior7.filter(
    (r) => r.aircraft > airStats.upper_fence || r.event_tag === '聯合戰備警巡'
  );
  const dropPct =
    prev7.aircraft_sum > 0
      ? round1(((prev7.aircraft_sum - cur7.aircraft_sum) / prev7.aircraft_sum) * 100)
      : 0;

  let rollingWindowAlert = null;
  if (dropPct >= 25 && priorPeaks.length) {
    const peakDay = priorPeaks.reduce((a, b) => (b.aircraft > a.aircraft ? b : a));
    rollingWindowAlert = {
      triggered: true,
      drop_pct: dropPct,
      current_7d_sum: cur7.aircraft_sum,
      prior_7d_sum: prev7.aircraft_sum,
      rolled_out_peak_date: peakDay.date,
      rolled_out_peak_value: peakDay.aircraft,
      rolled_out_peak_tag: peakDay.event_tag || '單日高峰',
      message: `本週 7 日累計共機 ${cur7.aircraft_sum} 架次，較前 7 日（${prev7.aircraft_sum} 架次）下降 ${dropPct}%，主因為 ${peakDay.date} 之「${peakDay.event_tag || '單日高峰'}（${peakDay.aircraft} 架次）」滑出 7 日滾動視窗；同時共艦維持日均 ${cur7.ships_avg} 艘次常態存在，切勿誤判為威脅驟降。`
    };
  }

  const recentAnomCount = enriched.slice(-7).filter((r) => r.is_aircraft_anomaly || r.is_ship_anomaly).length;
  const demoCount = ordered.filter((r) => r.verification_status === 'demo_seed').length;

  return {
    latest_date: ordered.at(-1)?.date || '',
    latest_interval: ordered.at(-1)?.interval || '',
    current_7d: cur7,
    prior_7d: prev7,
    baseline_30d: {
      aircraft: airStats,
      ships: shipStats,
      official_vessels: ovStats
    },
    rolling_window_alert: rollingWindowAlert,
    recent_7d_anomaly_count: recentAnomCount,
    has_demo_seed_rows: demoCount > 0,
    demo_seed_count: demoCount,
    entries: enriched
  };
}

function detectSyncWindows(sites) {
  if (!sites.length) return { north_sync_go: [], hengchun_sync_go: [], all_slot_labels: [] };
  const labels = sites[0].slots.map((s) => s.label);
  const north = sites.filter((s) => s.region === 'north');
  const south = sites.filter((s) => s.region === 'hengchun');
  const northSync = [];
  const southSync = [];

  for (let i = 0; i < labels.length; i += 1) {
    const nGo = north.filter((s) => s.slots[i]?.status === 'go').map((s) => s.name);
    if (nGo.length >= 2) northSync.push({ slot_index: i, label: labels[i], sites: nGo, count: nGo.length });
    const sGo = south.filter((s) => s.slots[i]?.status === 'go').map((s) => s.name);
    if (sGo.length >= 2) southSync.push({ slot_index: i, label: labels[i], sites: sGo, count: sGo.length });
  }
  return { north_sync_go: northSync, hengchun_sync_go: southSync, all_slot_labels: labels };
}

function classify2dRisk(sites, ledgerAnalysis, iwIndicators) {
  const totalSlots = sites.reduce(
    (s, site) => s + site.summary_24h.go_slots + site.summary_24h.marginal_slots + site.summary_24h.no_go_slots,
    0
  );
  const totalGo = sites.reduce((s, site) => s + site.summary_24h.go_slots, 0);
  const totalNoGo = sites.reduce((s, site) => s + site.summary_24h.no_go_slots, 0);
  const northGo = sites.filter((s) => s.region === 'north').reduce((a, b) => a + b.summary_24h.go_slots, 0);
  const southGo = sites.filter((s) => s.region === 'hengchun').reduce((a, b) => a + b.summary_24h.go_slots, 0);

  const goRatio = totalGo / Math.max(1, totalSlots);
  const nogoRatio = totalNoGo / Math.max(1, totalSlots);

  let envLevel = 'marginal';
  let envLabel = '局部勉可（區域分化）';
  if (goRatio >= 0.45 && nogoRatio < 0.25) {
    envLevel = 'favorable';
    envLabel = '適宜（多點開窗）';
  } else if (!(goRatio >= 0.15 || nogoRatio < 0.55)) {
    envLevel = 'unfavorable';
    envLabel = '不宜（多數超限受阻）';
  }

  const triggered = iwIndicators.filter((i) => i.status === 'triggered').length;
  const watch = iwIndicators.filter((i) => i.status === 'watch').length;
  const recentAnom = ledgerAnalysis.recent_7d_anomaly_count;

  let iwLevel = 'normal';
  let iwLabel = '常態基線';
  if (triggered >= 2 || (triggered >= 1 && recentAnom >= 2)) {
    iwLevel = 'high';
    iwLabel = '高度警戒';
  } else if (triggered >= 1 || recentAnom >= 2) {
    iwLevel = 'elevated';
    iwLabel = '徵候升高';
  } else if (watch >= 2 || recentAnom >= 1) {
    iwLevel = 'watch';
    iwLabel = '常態偏警（持續觀察）';
  }

  return {
    env_axis: {
      level: envLevel,
      label: envLabel,
      go_slots_24h: totalGo,
      no_go_slots_24h: totalNoGo,
      total_slots_24h: totalSlots,
      north_go_slots_24h: northGo,
      hengchun_go_slots_24h: southGo
    },
    iw_axis: {
      level: iwLevel,
      label: iwLabel,
      triggered_count: triggered,
      watch_count: watch,
      recent_7d_anomalies: recentAnom
    },
    executive_summary: `環境窗口與軍事徵候採獨立二維判讀：未來 24 小時全區 ${totalSlots} 個點位時段中，適宜開窗 ${totalGo} 時段（北部 ${northGo}、恆春 ${southGo}）、超限不宜 ${totalNoGo} 時段，環境軸判定為「${envLabel}」；軍事徵候軸因近 7 日異常 ${recentAnom} 次且 ${watch} 項預警徵候指標處於觀察狀態，判定為「${iwLabel}」。兩軸絕不混算為單一分數。`
  };
}

async function main() {
  const tp = getTaipeiParts();
  console.log(`[osint] Starting island-wide OSINT sync at ${tp.iso}`);

  const [sites, ledger, iwIndicators, redTeam] = await Promise.all([
    fs.readFile(path.join(OSINT_DATA_DIR, 'sites.json'), 'utf8').then(JSON.parse),
    fs.readFile(path.join(OSINT_DATA_DIR, 'mnd_ledger.json'), 'utf8').then(JSON.parse),
    fs.readFile(path.join(OSINT_DATA_DIR, 'iw_indicators.json'), 'utf8').then(JSON.parse),
    fs.readFile(path.join(OSINT_DATA_DIR, 'red_team_orbat.json'), 'utf8').then(JSON.parse)
  ]);

  const [cwaStatus, aviationMap] = await Promise.all([
    checkCwaStatus(),
    fetchAviation(sites.map((s) => s.icao), tp.iso)
  ]);

  const evaluatedSites = await Promise.all(
    sites.map(async (site) => {
      const [weather, marine] = await Promise.all([
        fetchWeather(site.lat, site.lon),
        site.op_type === 'amphibious' && site.marine_lat != null
          ? fetchMarine(site.marine_lat, site.marine_lon)
          : Promise.resolve(null)
      ]);
      return evaluateSite48h(
        site,
        weather.hourly,
        marine?.hourly || null,
        aviationMap[site.icao],
        tp.baseHourPrefix
      );
    })
  );

  const syncWindows = detectSyncWindows(evaluatedSites);
  const ledgerAnalysis = analyzeLedger(ledger);
  const riskMatrix = classify2dRisk(evaluatedSites, ledgerAnalysis, iwIndicators);

  const snapshot = {
    schema_version: '2.1.0',
    generated_at: tp.iso,
    sync_cutoff_label: tp.cutoffLabel,
    cwa_status: cwaStatus,
    provenance_summary: {
      weather_and_marine: {
        status: 'live',
        tier: 'live_public_model',
        label: '即時公開資料（Open-Meteo Weather & Marine 全臺統一口徑）'
      },
      aviation_metar_taf: {
        status: 'live',
        tier: 'official_verified',
        label: '官方公開航空氣象（NOAA AviationWeather.gov RCTP / RCKH）'
      },
      strait_ledger: {
        status: ledgerAnalysis.has_demo_seed_rows ? 'hybrid_seed' : 'verified',
        tier: ledgerAnalysis.has_demo_seed_rows ? 'demo_seed' : 'official_verified',
        label: ledgerAnalysis.has_demo_seed_rows
          ? '混合台帳：11/30–12/13 為原靜態版參考區間，12/14 起標記為示範延續資料（可接每日自動抓取替換）'
          : '每日 0600 官方確認台帳'
      }
    },
    risk_matrix: riskMatrix,
    synchronized_windows: syncWindows,
    sites: evaluatedSites,
    aviation_stations: aviationMap,
    ledger: ledgerAnalysis,
    iw_indicators: iwIndicators,
    red_team: redTeam
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(`[osint] Wrote ${OUTPUT_PATH} (${evaluatedSites.length} sites)`);
  console.log(`[osint] 2D Matrix => ENV: ${riskMatrix.env_axis.label} | I&W: ${riskMatrix.iw_axis.label}`);
}

main().catch((err) => {
  console.error('[osint] Fatal error:', err);
  process.exit(1);
});
