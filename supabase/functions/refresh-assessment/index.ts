/**
 * Supabase Edge Function: refresh-assessment
 *
 * 功能：當前台偵測到資料庫最新資料早於「今日台灣時間 06:00」時呼叫此端點。
 * 1. 先檢查 daily_runs 最新更新時間，若已 >= 最新 06:00 基準則直接回傳（防止多人同時開啟重複抓取）。
 * 2. 若確實過期，直接由 Supabase 讀取知識庫（beaches / vehicles / vehicle_categories），
 *    即時連線中央氣象署 Open Data API 抓取最新氣象、海象浮標與潮汐資料並重新運算。
 * 3. 將最新結果寫回 Supabase (daily_runs & daily_beach_assessments) 並回傳成功狀態。
 *
 * 所需 Edge Function Secrets：
 * - CWA_API_KEY
 * （SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY 由 Supabase 執行環境自動注入）
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const CWA_BASE = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore';
const STATUS_SEVERITY: Record<string, number> = { blue: 0, yellow: 1, red: 2 };
const SEVERITY_TO_STATUS = ['blue', 'yellow', 'red'];

function getTaipeiNowParts() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  return {
    now,
    dateStr: `${parts.year}-${parts.month}-${parts.day}`,
    hour: parseInt(parts.hour, 10)
  };
}

function getLatestTaipei0600Cutoff(): Date {
  const { dateStr, hour } = getTaipeiNowParts();
  const today0600 = new Date(`${dateStr}T06:00:00+08:00`);
  if (hour >= 6) return today0600;
  return new Date(today0600.getTime() - 24 * 60 * 60 * 1000);
}

function worstStatus(...statuses: string[]) {
  let maxSev = 0;
  for (const s of statuses) {
    const sev = STATUS_SEVERITY[s] ?? 0;
    if (sev > maxSev) maxSev = sev;
  }
  return SEVERITY_TO_STATUS[maxSev];
}

function calcCrosswind(windSpeedMs: number, windDirDeg: number, approachHeadingDeg: number) {
  const diffRad = ((windDirDeg - approachHeadingDeg) * Math.PI) / 180;
  return Number((Math.abs(Math.sin(diffRad)) * windSpeedMs).toFixed(2));
}

function windDirToLabel(deg: number) {
  const dirs = ['北', '北北東', '東北', '東北東', '東', '東南東', '東南', '南南東', '南', '南南西', '西南', '西南西', '西', '西北西', '西北', '北北西'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

function waveToSeaStateLabel(waveM: number) {
  if (waveM < 0.5) return '平靜 (0-2級)';
  if (waveM < 1.25) return '小浪 (3級)';
  if (waveM < 2.5) return '中浪 (4級)';
  if (waveM < 4.0) return '大浪 (5級)';
  return '巨浪 (6級+)';
}

function parseWindDirDeg(dirText = '') {
  const map: Record<string, number> = {
    '偏北風': 0, '北風': 0, '北北東風': 22, '東北風': 45, '東北東風': 67,
    '偏東風': 90, '東風': 90, '東南東風': 112, '東南風': 135, '南南東風': 157,
    '偏南風': 180, '南風': 180, '南南西風': 202, '西南風': 225, '西南西風': 247,
    '偏西風': 270, '西風': 270, '西北西風': 292, '西北風': 315, '北北西風': 337
  };
  return map[dirText.trim()] ?? 45;
}

function addDaysToDateStr(dateStr: string, offsetDays: number): string {
  const d = new Date(`${dateStr}T00:00:00+08:00`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}

function estimateWaveFromWind(windSpeedMs: number): number {
  return Number(Math.max(0.45, Math.min(3.5, 0.35 + windSpeedMs * 0.145)).toFixed(2));
}

function windToBeaufort(ms: number): number {
  const limits = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  for (let i = 0; i < limits.length; i++) {
    if (ms < limits[i]) return i;
  }
  return 12;
}

function mapWeatherTextToCode(wxText = '') {
  if (wxText.includes('雷')) return 'thunderstorm';
  if (wxText.includes('大雨') || wxText.includes('豪雨')) return 'heavy_rain';
  if (wxText.includes('雨')) return 'rain';
  if (wxText.includes('霧')) return 'fog';
  if (wxText.includes('陰')) return 'overcast';
  if (wxText.includes('多雲')) return 'cloudy';
  return 'clear';
}

function buildHourlySlots(base: any, tideRangeM: number, highTideHour: number) {
  const halfAmp = tideRangeM / 2;
  const slots = [];
  for (let h = 0; h < 24; h += 3) {
    const midH = h + 1.5;
    const phase = ((midH - highTideHour) / 12.42) * 2 * Math.PI;
    const tideHeightM = Number((Math.cos(phase) * halfAmp).toFixed(2));
    const diurnal = h >= 12 && h <= 18 ? 1.12 : h < 6 ? 0.9 : 1.0;
    slots.push({
      time_label: `${String(h).padStart(2, '0')}:00–${String(h + 3).padStart(2, '0')}:00`,
      start_hour: h,
      end_hour: h + 3,
      avg_wind_speed_ms: Number((base.avg_wind_speed_ms * diurnal).toFixed(1)),
      wind_dir_deg: base.wind_dir_deg,
      wave_height_m: Number((base.wave_height_m * (0.92 + (diurnal - 0.9) * 0.6)).toFixed(2)),
      visibility_km: base.visibility_km,
      rainfall_mm_hr: base.rainfall_mm_hr,
      has_lightning: base.has_lightning,
      tide_height_m: tideHeightM
    });
  }
  return slots;
}

function parseSlopeDenominator(slopeRatio?: string): number | null {
  if (!slopeRatio) return null;
  const match = slopeRatio.match(/1\s*:\s*(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

function evaluateVehicle(vehicle: any, beach: any, weather: any) {
  const reasons: string[] = [];
  const factors: string[] = [];

  if (vehicle.blocked_substrates?.includes(beach.substrate)) {
    factors.push('red');
    reasons.push(`底質阻絕(${beach.substrate_label})`);
  } else if (vehicle.caution_substrates?.includes(beach.substrate)) {
    factors.push('yellow');
    reasons.push(`底質受限(${beach.substrate_label})`);
  } else {
    factors.push('blue');
  }

  const th = vehicle.thresholds;
  if (weather.avg_wind_speed_ms > th.wind_speed_ms.yellow_max) {
    factors.push('red');
    reasons.push(`風速超標(${weather.avg_wind_speed_ms}m/s)`);
  } else if (weather.avg_wind_speed_ms > th.wind_speed_ms.blue_max) {
    factors.push('yellow');
    reasons.push(`風速偏強(${weather.avg_wind_speed_ms}m/s)`);
  }

  if (weather.wave_height_m > th.wave_height_m.yellow_max) {
    factors.push('red');
    reasons.push(`浪高超標(${weather.wave_height_m}m)`);
  } else if (weather.wave_height_m > th.wave_height_m.blue_max) {
    factors.push('yellow');
    reasons.push(`浪高警戒(${weather.wave_height_m}m)`);
  }

  const cw = calcCrosswind(weather.avg_wind_speed_ms, weather.wind_dir_deg, beach.approach_heading_deg);
  if (cw > th.crosswind_ms.yellow_max) {
    factors.push('red');
    reasons.push(`強側風(${cw}m/s)`);
  } else if (cw > th.crosswind_ms.blue_max) {
    factors.push('yellow');
    reasons.push(`側風影響(${cw}m/s)`);
  }

  if (weather.visibility_km < th.visibility_km.yellow_min) {
    factors.push('red');
    reasons.push(`低能見度(${weather.visibility_km}km)`);
  } else if (weather.visibility_km < th.visibility_km.blue_min) {
    factors.push('yellow');
    reasons.push(`能見度受限(${weather.visibility_km}km)`);
  }

  if (weather.rainfall_mm_hr > th.rainfall_mm_hr.yellow_max) {
    factors.push('red');
    reasons.push(`強降雨(${weather.rainfall_mm_hr}mm/h)`);
  } else if (weather.rainfall_mm_hr > th.rainfall_mm_hr.blue_max) {
    factors.push('yellow');
    reasons.push(`降雨影響(${weather.rainfall_mm_hr}mm/h)`);
  }

  if (weather.has_lightning) {
    factors.push(th.lightning_effect || 'yellow');
    reasons.push('雷擊警報');
  }

  if (vehicle.tide_sensitivity !== 'none' && Number(vehicle.min_beaching_depth_m) > 0) {
    const effDepth = Number((Number(beach.mean_nearshore_depth_m) + weather.tide_height_m).toFixed(2));
    if (effDepth < Number(vehicle.min_beaching_depth_m)) {
      factors.push('red');
      reasons.push(`水深不足(有效${effDepth}m < 需${vehicle.min_beaching_depth_m}m)`);
    } else if (effDepth < Number(vehicle.min_beaching_depth_m) + 0.3) {
      factors.push('yellow');
      reasons.push(`水深緊繃(有效${effDepth}m)`);
    }
  }

  if (vehicle.tide_sensitivity === 'high' && typeof weather.tide_delta_m === 'number' && weather.tide_delta_m < -0.5) {
    factors.push('yellow');
    reasons.push(`急退潮坐灘風險(3h降${Math.abs(weather.tide_delta_m).toFixed(1)}m)`);
  }

  const slopeDenom = parseSlopeDenominator(beach.slope_ratio);
  if (vehicle.category_id === 'lst' && slopeDenom && slopeDenom > 60) {
    factors.push('yellow');
    reasons.push(`緩坡提前觸底風險(${beach.slope_ratio})`);
  }

  if (vehicle.category_id === 'aav' && beach.substrate === 'mudflat' && weather.tide_height_m < 0) {
    factors.push('yellow');
    reasons.push(`低潮泥灘裸露(潮位${weather.tide_height_m}m，陷車風險高)`);
  }

  const defaultOk =
    vehicle.category_id === 'lpd_lhd'
      ? '外海泛水／起降可行（母艦不直接搶灘）'
      : '各項天候與水深條件符合標準';

  return {
    vehicle_id: vehicle.id,
    category_id: vehicle.category_id,
    name: vehicle.name,
    alias: vehicle.alias,
    icon: vehicle.icon,
    draft_m: Number(vehicle.draft_m),
    draft_display: vehicle.draft_display,
    min_beaching_depth_m: Number(vehicle.min_beaching_depth_m),
    status: worstStatus(...factors),
    reasons: reasons.length ? reasons : [defaultOk]
  };
}

function rollupCategories(categories: any[], vResults: any[]) {
  const surface = vResults.filter((v) => v.category_id === 'lcac' || v.category_id === 'aav');
  const surfaceBlocked = surface.length > 0 && surface.every((v) => v.status === 'red');

  return categories.map((cat) => {
    const items = vResults
      .filter((v) => v.category_id === cat.id)
      .map((item) => {
        if (cat.id === 'lpd_lhd' && surfaceBlocked && item.status === 'blue') {
          return {
            ...item,
            status: 'yellow',
            reasons: ['平面突擊子載具（氣墊艇／兩棲裝甲）全數受阻，僅限外海垂直機降（母艦不直接搶灘）']
          };
        }
        return item;
      });
    const blue = items.filter((i) => i.status === 'blue').length;
    const yellow = items.filter((i) => i.status === 'yellow').length;
    const red = items.filter((i) => i.status === 'red').length;
    const status = items.length > 0 && blue === items.length ? 'blue' : blue > 0 || yellow > 0 ? 'yellow' : 'red';
    return {
      category_id: cat.id,
      category_name: cat.name,
      short_name: cat.short_name,
      name_en: cat.name_en,
      icon: cat.icon,
      status,
      counts: { total: items.length, blue, yellow, red },
      vehicles: items
    };
  });
}

function determineOverallStatus(catRollups: any[], hasLightning: boolean) {
  const primary = catRollups.filter((c) => ['lcac', 'aav', 'lcu', 'lst'].includes(c.category_id));
  const blueCats = primary.filter((c) => c.status === 'blue').length;
  const yellowCats = primary.filter((c) => c.status === 'yellow').length;
  if (blueCats >= 3 && !hasLightning) return 'blue';
  if (blueCats >= 1 || yellowCats >= 2) return 'yellow';
  return 'red';
}

async function sbFetch(url: string, serviceKey: string, path: string, init?: RequestInit) {
  const headers: Record<string, string> = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined)
  };
  if (serviceKey.startsWith('eyJ')) headers.Authorization = `Bearer ${serviceKey}`;
  const res = await fetch(`${url.replace(/\/$/, '')}/rest/v1/${path}`, { ...init, headers });
  if (!res.ok) throw new Error(`Supabase ${path} HTTP ${res.status}: ${await res.text()}`);
  return res.json();
}

async function fetchCwa(datasetId: string, apiKey: string, params: Record<string, string> = {}) {
  const u = new URL(`${CWA_BASE}/${datasetId}`);
  u.searchParams.set('Authorization', apiKey);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  const res = await fetch(u.toString(), { signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`CWA ${datasetId} HTTP ${res.status}`);
  return res.json();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const cwaApiKey = Deno.env.get('CWA_API_KEY') || '';

    if (!supabaseUrl || !serviceKey || !cwaApiKey) {
      return new Response(
        JSON.stringify({ error: '缺少必要環境變數 (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY / CWA_API_KEY)' }),
        { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    const body = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const force = Boolean(body?.force);
    const cutoff = getLatestTaipei0600Cutoff();

    // 1. 檢查最新一筆 daily_runs 是否已經 >= 最新 06:00 基準
    const latestRuns = await sbFetch(supabaseUrl, serviceKey, 'daily_runs?select=*&order=assessment_date.desc&limit=1');
    if (!force && latestRuns.length > 0 && new Date(latestRuns[0].generated_at).getTime() >= cutoff.getTime()) {
      return new Response(
        JSON.stringify({
          updated: false,
          already_fresh: true,
          assessment_date: latestRuns[0].assessment_date,
          generated_at: latestRuns[0].generated_at
        }),
        { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
      );
    }

    // 2. 讀取知識庫與連線中央氣象署 Open Data API（今日實測＋未來 7 日預報與潮汐）
    const { dateStr: assessmentDate } = getTaipeiNowParts();
    const dates = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(assessmentDate, i));

    const countyDatasets = ['F-D0047-003', 'F-D0047-007', 'F-D0047-011', 'F-D0047-051', 'F-D0047-055', 'F-D0047-071'];
    const [beaches, vehicles, categories, buoyRes] = await Promise.all([
      sbFetch(supabaseUrl, serviceKey, 'beaches?select=*&order=sort_order.asc'),
      sbFetch(supabaseUrl, serviceKey, 'vehicles?select=*'),
      sbFetch(supabaseUrl, serviceKey, 'vehicle_categories?select=*&order=sort_order.asc'),
      fetchCwa('O-B0075-001', cwaApiKey).catch(() => null)
    ]);

    const tideLocs = [...new Set(beaches.map((b: any) => b.cwa_mapping?.tide_station).filter(Boolean))].join(',');
    const [countyResults, tideRes] = await Promise.all([
      Promise.all(countyDatasets.map((ds) => fetchCwa(ds, cwaApiKey).catch(() => null))),
      tideLocs ? fetchCwa('F-A0021-001', cwaApiKey, { LocationName: tideLocs }).catch(() => null) : Promise.resolve(null)
    ]);

    const targetKeys = new Set(
      beaches.map((b: any) => `${b.cwa_mapping?.forecast_county || ''}|${b.cwa_mapping?.forecast_township || ''}`)
    );
    const weeklyForecast: Record<string, Record<string, any>> = {};
    for (const raw of countyResults) {
      const group = raw?.records?.Locations?.[0];
      const countyName = group?.LocationsName || '';
      const locs = group?.Location || [];
      for (const loc of locs) {
        const key = `${countyName}|${loc.LocationName}`;
        if (!targetKeys.has(key)) continue;
        weeklyForecast[key] = {};
        const els = loc.WeatherElement || [];
        const findEl = (elName: string) => els.find((e: any) => e.ElementName === elName)?.Time || [];
        const wxTimes = findEl('天氣現象');
        const wsTimes = findEl('風速');
        const wdTimes = findEl('風向');
        const popTimes = findEl('12小時降雨機率');

        for (const dStr of dates) {
          const pick = (arr: any[]) => {
            const matches = arr.filter((t) => (t.StartTime || '').startsWith(dStr));
            return matches.find((t) => (t.StartTime || '').includes('T06:00')) || matches[0] || arr[0];
          };
          const valOf = (t: any) => {
            const ev = t?.ElementValue?.[0];
            return ev ? String(Object.values(ev)[0]) : null;
          };
          weeklyForecast[key][dStr] = {
            wx: valOf(pick(wxTimes)) || '多雲',
            windSpeed: parseFloat(valOf(pick(wsTimes)) || '6.5') || 6.5,
            windDir: valOf(pick(wdTimes)) || '東北風',
            pop: parseFloat(valOf(pick(popTimes)) || '10') || 10
          };
        }
      }
    }

    const buoyWaveById: Record<string, number> = {};
    const seaStations = buoyRes?.Records?.SeaSurfaceObs?.Location || [];
    for (const st of seaStations) {
      const sid = st.Station?.StationID;
      if (!sid) continue;
      const obs = st?.StationObsTimes?.StationObsTime || [];
      for (let i = obs.length - 1; i >= 0; i--) {
        const w = parseFloat(obs[i]?.WeatherElements?.WaveHeight);
        if (!Number.isNaN(w) && w > 0) {
          buoyWaveById[sid] = Number(w.toFixed(2));
          break;
        }
      }
    }
    const resolveBuoy = (preferredId?: string) => {
      if (preferredId && buoyWaveById[preferredId] !== undefined) return buoyWaveById[preferredId];
      for (const sid of ['46757B', 'C6AH2', '46694A', 'WRA007', 'C6U01']) {
        if (buoyWaveById[sid] !== undefined) return buoyWaveById[sid];
      }
      return null;
    };

    const tideByStationDate: Record<string, Record<string, any[]>> = {};
    for (const tf of tideRes?.records?.TideForecasts || []) {
      const locName = tf.Location?.LocationName;
      if (!locName) continue;
      tideByStationDate[locName] = {};
      for (const d of tf.Location?.TimePeriods?.Daily || []) {
        if (!d.Date || !d.Time) continue;
        tideByStationDate[locName][d.Date] = d.Time.map((t: any) => ({
          type: t.Tide === '滿潮' ? 'high' : 'low',
          time: (t.DateTime || '').slice(11, 16),
          height_m: Number(((parseFloat(t.TideHeights?.AboveTWVD) || 0) / 100).toFixed(2))
        })).sort((a: any, b: any) => a.time.localeCompare(b.time));
      }
    }

    // 3. 計算今日＋未來 6 日（共 7 天）× 8 段海灘完整評估
    const forecastDays = dates.map((dStr, dayIdx) => {
      const dayBeaches = beaches.map((beach: any) => {
        const key = `${beach.cwa_mapping?.forecast_county || ''}|${beach.cwa_mapping?.forecast_township || ''}`;
        const tw = weeklyForecast[key]?.[dStr] || {
          wx: '多雲',
          windSpeed: 6.5,
          windDir: '東北風',
          pop: 10
        };
        const wxCode = mapWeatherTextToCode(tw.wx);
        const windDirDeg = parseWindDirDeg(tw.windDir);
        const hasLightning = tw.wx.includes('雷');
        const rainfallMm = tw.pop >= 70 ? 8.0 : tw.pop >= 40 ? 2.5 : 0.0;
        const visibilityKm = wxCode === 'fog' ? 1.2 : wxCode === 'heavy_rain' ? 2.5 : wxCode === 'rain' ? 5.5 : 10.0;
        const regionalBuoyM = dayIdx === 0 ? resolveBuoy(beach.cwa_mapping?.buoy_id) : null;
        const waveM = regionalBuoyM !== null ? regionalBuoyM : estimateWaveFromWind(tw.windSpeed);

        const schedule = tideByStationDate[beach.cwa_mapping?.tide_station]?.[dStr] || [];
        const highs = schedule.filter((s) => s.type === 'high');
        const lows = schedule.filter((s) => s.type === 'low');
        const tideSummary = highs.length && lows.length
          ? `滿潮 ${highs.map((h) => h.time).join(' / ')}・乾潮 ${lows.map((l) => l.time).join(' / ')}`
          : '滿潮 10:00 / 22:20・乾潮 03:50 / 16:10';
        const heights = schedule.map((s) => s.height_m);
        const minH = heights.length ? Math.min(...heights) : -(Number(beach.tidal_range_m) / 2);
        const maxH = heights.length ? Math.max(...heights) : Number(beach.tidal_range_m) / 2;
        const firstHighH = highs[0]?.time
          ? parseInt(highs[0].time.slice(0, 2), 10) + parseInt(highs[0].time.slice(3, 5), 10) / 60
          : 10.0;

        const core = {
          weather_code: wxCode,
          weather_label: tw.wx,
          visibility_km: visibilityKm,
          rainfall_mm_hr: rainfallMm,
          has_lightning: hasLightning,
          avg_wind_speed_ms: Number(tw.windSpeed.toFixed(1)),
          gust_wind_speed_ms: Number((tw.windSpeed * 1.35).toFixed(1)),
          wind_dir_deg: windDirDeg,
          wave_height_m: waveM
        };

        const hourlySlots = buildHourlySlots(core, maxH - minH || Number(beach.tidal_range_m), firstHighH);
        const morningSlot = hourlySlots.find((s) => s.start_hour === 6) || hourlySlots[2];

        const evaluatedSlots = hourlySlots.map((slot, idx) => {
          const tideDeltaM =
            idx + 1 < hourlySlots.length
              ? Number((hourlySlots[idx + 1].tide_height_m - slot.tide_height_m).toFixed(2))
              : idx > 0
                ? Number((slot.tide_height_m - hourlySlots[idx - 1].tide_height_m).toFixed(2))
                : 0;
          const vr = vehicles.map((v: any) => evaluateVehicle(v, beach, { ...slot, tide_delta_m: tideDeltaM }));
          const cr = rollupCategories(categories, vr);
          const st = determineOverallStatus(cr, slot.has_lightning);
          const blueV = vr.filter((x: any) => x.status === 'blue').length;
          const yellowV = vr.filter((x: any) => x.status === 'yellow').length;
          const cw = calcCrosswind(slot.avg_wind_speed_ms, slot.wind_dir_deg, beach.approach_heading_deg);
          return {
            time_label: slot.time_label,
            start_hour: slot.start_hour,
            end_hour: slot.end_hour,
            tide_height_m: slot.tide_height_m,
            tide_delta_m: tideDeltaM,
            wave_height_m: slot.wave_height_m,
            avg_wind_speed_ms: slot.avg_wind_speed_ms,
            crosswind_ms: cw,
            overall_status: st,
            blue_vehicles: blueV,
            yellow_vehicles: yellowV,
            score: Number((blueV * 100 + yellowV * 30 - slot.wave_height_m * 15 - cw * 3 + slot.tide_height_m * 8 - (slot.has_lightning ? 120 : 0)).toFixed(1))
          };
        });

        const viable = evaluatedSlots.filter((s) => s.overall_status !== 'red');
        let bestWindow = '全日不建議登陸';
        if (viable.length > 0) {
          const top = [...viable].sort((a, b) => b.score - a.score)[0];
          const nextS = viable.find((s) => s.start_hour === top.end_hour && s.score >= top.score - 45);
          const startH = top.start_hour;
          const endH = nextS ? nextS.end_hour : top.end_hour;
          const fmt = (h: number) => `${String(h).padStart(2, '0')}:00`;
          bestWindow = `${fmt(startH)}–${fmt(endH)} ${top.overall_status === 'blue' ? '（有利）' : '（受限）'}`;
        }

        const maxDailyTideM = Math.max(morningSlot.tide_height_m, ...hourlySlots.map((s) => s.tide_height_m), ...heights);
        const cwMs = calcCrosswind(core.avg_wind_speed_ms, core.wind_dir_deg, beach.approach_heading_deg);
        const cwImpact = cwMs <= 5.5 ? 'none' : cwMs <= 9.5 ? 'moderate' : 'severe';
        const vResults = vehicles.map((v: any) => evaluateVehicle(v, beach, { ...core, tide_height_m: maxDailyTideM }));
        const catRollups = rollupCategories(categories, vResults);
        const overallStatus = determineOverallStatus(catRollups, core.has_lightning);

        const constraints: string[] = [];
        if (core.has_lightning) constraints.push('雷擊威脅');
        if (core.wave_height_m >= 2.0) constraints.push(`浪高${core.wave_height_m}m`);
        else if (core.wave_height_m >= 1.3) constraints.push(`中浪${core.wave_height_m}m`);
        if (cwImpact === 'severe') constraints.push(`強側風${cwMs}m/s`);
        else if (cwImpact === 'moderate') constraints.push(`側風${cwMs}m/s`);
        if (beach.substrate === 'shallow_reef') constraints.push('藻礁底質阻絕');
        if (beach.substrate === 'mudflat') constraints.push('河口泥灘易陷車');

        const cText = constraints.length ? `主要限制：${constraints.join('、')}。` : '海氣象條件整體平穩。';
        const blueNames = catRollups.filter((c) => c.status === 'blue').map((c) => c.short_name);
        const yellowNames = catRollups.filter((c) => c.status === 'yellow').map((c) => c.short_name);
        const tacticalSummary =
          overallStatus === 'blue'
            ? `適合登陸。${blueNames.join('、')}均可作業；${cText}`
            : overallStatus === 'yellow'
              ? `勉強可行（限${[...blueNames, ...yellowNames].slice(0, 3).join('、') || '部分載具'}高潮時段）。${cText}`
              : `不適合登陸。${cText}`;

        return {
          beach_id: beach.id,
          order: beach.sort_order,
          beach_name: beach.name,
          short_name: beach.short_name,
          county: beach.county,
          township: beach.township,
          substrate: beach.substrate,
          substrate_label: beach.substrate_label,
          center: { lat: beach.center_lat, lng: beach.center_lng },
          weather_code: core.weather_code,
          weather_label: core.weather_label,
          visibility_km: core.visibility_km,
          rainfall_mm_hr: core.rainfall_mm_hr,
          has_lightning: core.has_lightning,
          avg_wind_speed_ms: core.avg_wind_speed_ms,
          gust_wind_speed_ms: core.gust_wind_speed_ms,
          beaufort_scale: windToBeaufort(core.avg_wind_speed_ms),
          wind_dir_deg: core.wind_dir_deg,
          wind_dir_label: windDirToLabel(core.wind_dir_deg),
          crosswind_ms: cwMs,
          crosswind_impact: cwImpact,
          wave_height_m: core.wave_height_m,
          sea_state_label: waveToSeaStateLabel(core.wave_height_m),
          tide_summary: tideSummary,
          tide_level_range_m: `${minH >= 0 ? '+' : ''}${minH.toFixed(1)}m ~ +${maxH.toFixed(1)}m`,
          current_tide_m: morningSlot.tide_height_m,
          tide_schedule: schedule,
          overall_status: overallStatus,
          best_landing_window: bestWindow,
          tactical_summary: tacticalSummary,
          category_assessments: catRollups,
          hourly_slots: evaluatedSlots
        };
      });

      const dayCounts = {
        blue: dayBeaches.filter((r: any) => r.overall_status === 'blue').length,
        yellow: dayBeaches.filter((r: any) => r.overall_status === 'yellow').length,
        red: dayBeaches.filter((r: any) => r.overall_status === 'red').length
      };
      const wd = new Intl.DateTimeFormat('zh-TW', { timeZone: 'Asia/Taipei', weekday: 'short' }).format(
        new Date(`${dStr}T12:00:00+08:00`)
      );
      return {
        date: dStr,
        day_offset: dayIdx,
        weekday: wd,
        label: dayIdx === 0 ? `今日 (${dStr.slice(5)} ${wd})` : `${dStr.slice(5)} (${wd})`,
        summary_counts: dayCounts,
        overall_summary: `${dStr}（${wd}）共 ${dayBeaches.length} 段海岸：適合 ${dayCounts.blue} 段、勉強 ${dayCounts.yellow} 段、不宜 ${dayCounts.red} 段。`,
        beaches: dayBeaches
      };
    });

    const assessedRows = forecastDays[0].beaches;
    const counts = forecastDays[0].summary_counts;
    const overallSummary = `新竹鹽港溪至宜蘭東澳南溪共 ${assessedRows.length} 段海岸：適宜登陸 ${counts.blue} 段、勉可登陸 ${counts.yellow} 段、不宜登陸 ${counts.red} 段。`;
    const generatedAt = new Date().toISOString();

    // 4. 寫入 Supabase daily_runs（含 7 日 forecast_days）& daily_beach_assessments
    const [runRow] = await sbFetch(supabaseUrl, serviceKey, 'daily_runs?on_conflict=assessment_date', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify([
        {
          assessment_date: assessmentDate,
          generated_at: generatedAt,
          data_source: 'cwa_opendata',
          status: 'success',
          overall_summary: overallSummary,
          raw_meta: {
            note: '由前台 06:00 偵測觸發即時連線中央氣象署更新（含未來 7 日預報）',
            counts,
            forecast_days: forecastDays
          }
        }
      ])
    });

    await sbFetch(supabaseUrl, serviceKey, 'daily_beach_assessments?on_conflict=assessment_date,beach_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: JSON.stringify(
        assessedRows.map((row: any) => ({
          run_id: runRow.id,
          assessment_date: assessmentDate,
          beach_id: row.beach_id,
          weather_code: row.weather_code,
          weather_label: row.weather_label,
          visibility_km: row.visibility_km,
          rainfall_mm_hr: row.rainfall_mm_hr,
          has_lightning: row.has_lightning,
          avg_wind_speed_ms: row.avg_wind_speed_ms,
          gust_wind_speed_ms: row.gust_wind_speed_ms,
          wind_dir_deg: row.wind_dir_deg,
          wind_dir_label: row.wind_dir_label,
          crosswind_ms: row.crosswind_ms,
          crosswind_impact: row.crosswind_impact,
          wave_height_m: row.wave_height_m,
          sea_state_label: row.sea_state_label,
          tide_summary: row.tide_summary,
          tide_level_range_m: row.tide_level_range_m,
          current_tide_m: row.current_tide_m,
          tide_schedule: row.tide_schedule,
          overall_status: row.overall_status,
          best_landing_window: row.best_landing_window,
          tactical_summary: row.tactical_summary,
          category_assessments: row.category_assessments,
          hourly_slots: row.hourly_slots
        }))
      )
    });

    return new Response(
      JSON.stringify({
        updated: true,
        assessment_date: assessmentDate,
        generated_at: generatedAt,
        overall_summary: overallSummary
      }),
      { headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : String(err) }),
      { status: 500, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' } }
    );
  }
});
