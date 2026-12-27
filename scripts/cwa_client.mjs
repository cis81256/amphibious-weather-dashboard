/**
 * 中央氣象署 Open Data API 串接模組（新竹鹽港溪—宜蘭東澳南溪・6 縣市 21 段海岸）
 *
 * 串接資料集：
 * - 宜蘭縣 1 週預報：F-D0047-003
 * - 桃園市 1 週預報：F-D0047-007
 * - 新竹縣 1 週預報：F-D0047-011
 * - 基隆市 1 週預報：F-D0047-051
 * - 新竹市 1 週預報：F-D0047-055
 * - 新北市 1 週預報：F-D0047-071
 * - 未來 1 個月潮汐預報：F-A0021-001（依 beaches.json 動態組合潮汐站）
 * - 海象浮標即時觀測：O-B0075-001（依海域分區對應新竹／富貴角／龍洞／龜山島／蘇澳浮標）
 */

const CWA_BASE = 'https://opendata.cwa.gov.tw/api/v1/rest/datastore';

const COUNTY_WEEKLY_DATASETS = [
  'F-D0047-003', // 宜蘭縣
  'F-D0047-007', // 桃園市
  'F-D0047-011', // 新竹縣
  'F-D0047-051', // 基隆市
  'F-D0047-055', // 新竹市
  'F-D0047-071'  // 新北市
];

async function fetchCwaJson(datasetId, apiKey, params = {}) {
  const url = new URL(`${CWA_BASE}/${datasetId}`);
  url.searchParams.set('Authorization', apiKey);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
  }
  const res = await fetch(url.toString(), {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) {
    throw new Error(`CWA API ${datasetId} HTTP ${res.status}`);
  }
  return res.json();
}

function addDaysToDateStr(dateStr, offsetDays) {
  const d = new Date(`${dateStr}T00:00:00+08:00`);
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(d);
}

function parseWindDirDeg(dirText) {
  const map = {
    '偏北風': 0, '北風': 0, 'N': 0,
    '北北東風': 22, 'NNE': 22,
    '東北風': 45, 'NE': 45,
    '東北東風': 67, 'ENE': 67,
    '偏東風': 90, '東風': 90, 'E': 90,
    '東南東風': 112, 'ESE': 112,
    '東南風': 135, 'SE': 135,
    '南南東風': 157, 'SSE': 157,
    '偏南風': 180, '南風': 180, 'S': 180,
    '南南西風': 202, 'SSW': 202,
    '西南風': 225, 'SW': 225,
    '西南西風': 247, 'WSW': 247,
    '偏西風': 270, '西風': 270, 'W': 270,
    '西北西風': 292, 'WNW': 292,
    '西北風': 315, 'NW': 315,
    '北北西風': 337, 'NNW': 337
  };
  return map[dirText?.trim()] ?? 45;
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

function estimateWaveFromWind(windSpeedMs) {
  return Number(Math.max(0.45, Math.min(3.5, 0.35 + windSpeedMs * 0.145)).toFixed(2));
}

function buildHourlySlots(baseWeather, tideRangeM, highTideHour = 9.5) {
  const halfAmp = tideRangeM / 2;
  const slots = [];
  for (let h = 0; h < 24; h += 3) {
    const midH = h + 1.5;
    const phase = ((midH - highTideHour) / 12.42) * 2 * Math.PI;
    const tideHeightM = Number((Math.cos(phase) * halfAmp).toFixed(2));
    const diurnalWindFactor = h >= 12 && h <= 18 ? 1.12 : h < 6 ? 0.9 : 1.0;
    const windSpeed = Number((baseWeather.avg_wind_speed_ms * diurnalWindFactor).toFixed(1));
    const waveHeight = Number((baseWeather.wave_height_m * (0.92 + (diurnalWindFactor - 0.9) * 0.6)).toFixed(2));

    slots.push({
      time_label: `${String(h).padStart(2, '0')}:00–${String(h + 3).padStart(2, '0')}:00`,
      start_hour: h,
      end_hour: h + 3,
      avg_wind_speed_ms: windSpeed,
      wind_dir_deg: baseWeather.wind_dir_deg,
      wave_height_m: waveHeight,
      visibility_km: baseWeather.visibility_km,
      rainfall_mm_hr: baseWeather.rainfall_mm_hr,
      has_lightning: baseWeather.has_lightning,
      tide_height_m: tideHeightM
    });
  }
  return slots;
}

export function generateMockWeatherForBeaches(beaches, assessmentDate, dayOffset = 0) {
  const dayWindScale = [1.0, 0.85, 0.72, 0.65, 0.88, 1.15, 0.95][dayOffset % 7];
  const dayWaveScale = [1.0, 0.82, 0.70, 0.62, 0.85, 1.18, 0.92][dayOffset % 7];

  const zoneDefaults = {
    hsinchu: { weather_code: 'cloudy', weather_label: '多雲時晴', visibility_km: 9.5, rainfall_mm_hr: 0.0, has_lightning: false, avg_wind_speed_ms: 8.6, wind_dir_deg: 38, wave_height_m: 1.35, high_tide_hour: 10.4 },
    taoyuan: { weather_code: 'cloudy', weather_label: '多雲', visibility_km: 9.0, rainfall_mm_hr: 0.5, has_lightning: false, avg_wind_speed_ms: 8.4, wind_dir_deg: 46, wave_height_m: 1.25, high_tide_hour: 10.0 },
    north_coast: { weather_code: 'overcast', weather_label: '陰時多雲短暫雨', visibility_km: 6.8, rainfall_mm_hr: 2.0, has_lightning: false, avg_wind_speed_ms: 10.6, wind_dir_deg: 52, wave_height_m: 1.85, high_tide_hour: 9.2 },
    keelung_ne: { weather_code: 'rain', weather_label: '陰有局部雨', visibility_km: 5.5, rainfall_mm_hr: 3.5, has_lightning: false, avg_wind_speed_ms: 11.4, wind_dir_deg: 58, wave_height_m: 2.15, high_tide_hour: 8.4 },
    yilan: { weather_code: 'rain', weather_label: '陰短暫陣雨', visibility_km: 6.2, rainfall_mm_hr: 3.0, has_lightning: false, avg_wind_speed_ms: 9.6, wind_dir_deg: 65, wave_height_m: 1.95, high_tide_hour: 6.8 }
  };

  const profiles = {
    'xiangshan-yangang': { weather_code: 'cloudy', weather_label: '多雲時晴', visibility_km: 10.0, rainfall_mm_hr: 0.0, has_lightning: false, avg_wind_speed_ms: 8.2, wind_dir_deg: 35, wave_height_m: 1.2, high_tide_hour: 10.6 },
    'nanliao-zhubei': { weather_code: 'cloudy', weather_label: '多雲', visibility_km: 9.5, rainfall_mm_hr: 0.0, has_lightning: false, avg_wind_speed_ms: 9.4, wind_dir_deg: 36, wave_height_m: 1.4, high_tide_hour: 10.5 },
    'xinfeng-hongmaogang': { weather_code: 'rain', weather_label: '多雲局部陣雨', visibility_km: 7.0, rainfall_mm_hr: 3.0, has_lightning: false, avg_wind_speed_ms: 9.8, wind_dir_deg: 32, wave_height_m: 1.45, high_tide_hour: 10.4 },
    'kejian-fuxing': { weather_code: 'cloudy', weather_label: '多雲', visibility_km: 10.5, rainfall_mm_hr: 0.0, has_lightning: false, avg_wind_speed_ms: 7.8, wind_dir_deg: 38, wave_height_m: 1.1, high_tide_hour: 10.3 },
    'yongan-golden-coast': { weather_code: 'clear', weather_label: '晴時多雲', visibility_km: 12.0, rainfall_mm_hr: 0.0, has_lightning: false, avg_wind_speed_ms: 6.2, wind_dir_deg: 35, wave_height_m: 0.9, high_tide_hour: 10.2 },
    'datan-algal-reef': { weather_code: 'cloudy', weather_label: '多雲', visibility_km: 9.5, rainfall_mm_hr: 0.0, has_lightning: false, avg_wind_speed_ms: 8.4, wind_dir_deg: 42, wave_height_m: 1.15, high_tide_hour: 10.1 },
    'guanyin-beach': { weather_code: 'cloudy', weather_label: '多雲', visibility_km: 10.0, rainfall_mm_hr: 0.0, has_lightning: false, avg_wind_speed_ms: 7.4, wind_dir_deg: 55, wave_height_m: 1.05, high_tide_hour: 10.1 },
    'caota-dunes': { weather_code: 'overcast', weather_label: '陰時多雲', visibility_km: 7.0, rainfall_mm_hr: 1.0, has_lightning: false, avg_wind_speed_ms: 11.0, wind_dir_deg: 45, wave_height_m: 1.65, high_tide_hour: 10.0 },
    'xucuogang': { weather_code: 'cloudy', weather_label: '多雲', visibility_km: 7.5, rainfall_mm_hr: 1.0, has_lightning: false, avg_wind_speed_ms: 8.8, wind_dir_deg: 48, wave_height_m: 1.35, high_tide_hour: 9.9 },
    'zhuwei-shalun': { weather_code: 'cloudy', weather_label: '多雲時陰', visibility_km: 8.5, rainfall_mm_hr: 0.5, has_lightning: false, avg_wind_speed_ms: 9.2, wind_dir_deg: 50, wave_height_m: 1.4, high_tide_hour: 9.8 },
    'haihu-linkou': { weather_code: 'overcast', weather_label: '陰時多雲', visibility_km: 7.8, rainfall_mm_hr: 1.0, has_lightning: false, avg_wind_speed_ms: 10.2, wind_dir_deg: 50, wave_height_m: 1.75, high_tide_hour: 9.6 },
    'bali-taipei-port': { weather_code: 'overcast', weather_label: '陰時多雲', visibility_km: 7.5, rainfall_mm_hr: 1.5, has_lightning: false, avg_wind_speed_ms: 10.4, wind_dir_deg: 52, wave_height_m: 1.8, high_tide_hour: 9.4 },
    'tamsui-sanzhi': { weather_code: 'overcast', weather_label: '陰短暫雨', visibility_km: 6.5, rainfall_mm_hr: 2.0, has_lightning: false, avg_wind_speed_ms: 10.8, wind_dir_deg: 55, wave_height_m: 1.9, high_tide_hour: 9.2 },
    'shimen-baishawan': { weather_code: 'rain', weather_label: '陰有陣雨', visibility_km: 5.8, rainfall_mm_hr: 3.0, has_lightning: false, avg_wind_speed_ms: 12.2, wind_dir_deg: 55, wave_height_m: 2.25, high_tide_hour: 8.9 },
    'jinshan-wanli': { weather_code: 'rain', weather_label: '陰有短暫雨', visibility_km: 6.0, rainfall_mm_hr: 2.5, has_lightning: false, avg_wind_speed_ms: 11.2, wind_dir_deg: 58, wave_height_m: 2.05, high_tide_hour: 8.5 },
    'keelung-ruifang': { weather_code: 'rain', weather_label: '陰有雨', visibility_km: 5.2, rainfall_mm_hr: 4.0, has_lightning: false, avg_wind_speed_ms: 11.6, wind_dir_deg: 60, wave_height_m: 2.2, high_tide_hour: 8.3 },
    'gongliao-fulong': { weather_code: 'rain', weather_label: '陰有短暫雨', visibility_km: 6.0, rainfall_mm_hr: 3.0, has_lightning: false, avg_wind_speed_ms: 11.0, wind_dir_deg: 62, wave_height_m: 2.1, high_tide_hour: 7.6 },
    'toucheng-waiao': { weather_code: 'rain', weather_label: '陰短暫雨', visibility_km: 6.5, rainfall_mm_hr: 2.5, has_lightning: false, avg_wind_speed_ms: 9.8, wind_dir_deg: 65, wave_height_m: 1.95, high_tide_hour: 7.0 },
    'zhuangwei-lanyang': { weather_code: 'overcast', weather_label: '陰時多雲短暫雨', visibility_km: 7.2, rainfall_mm_hr: 2.0, has_lightning: false, avg_wind_speed_ms: 9.2, wind_dir_deg: 68, wave_height_m: 1.85, high_tide_hour: 6.8 },
    'wujie-lize': { weather_code: 'overcast', weather_label: '陰時多雲', visibility_km: 7.5, rainfall_mm_hr: 1.5, has_lightning: false, avg_wind_speed_ms: 9.0, wind_dir_deg: 68, wave_height_m: 1.8, high_tide_hour: 6.7 },
    'suao-dongao': { weather_code: 'rain', weather_label: '陰短暫陣雨', visibility_km: 6.0, rainfall_mm_hr: 3.5, has_lightning: false, avg_wind_speed_ms: 10.4, wind_dir_deg: 70, wave_height_m: 2.1, high_tide_hour: 6.5 }
  };

  const result = {};
  for (const beach of beaches) {
    const base = profiles[beach.id] || zoneDefaults[beach.zone] || zoneDefaults.taoyuan;
    const wind = Number((base.avg_wind_speed_ms * dayWindScale).toFixed(1));
    const wave = Number((base.wave_height_m * dayWaveScale).toFixed(2));
    const halfAmp = Number((beach.tidal_range_m / 2).toFixed(2));
    const h1 = (base.high_tide_hour + dayOffset * 0.83) % 12.4;
    const h2 = (h1 + 12.4) % 24;
    const l1 = (h1 - 6.2 + 24) % 24;
    const l2 = (h1 + 6.2) % 24;
    const fmt = (hr) => {
      const hh = Math.floor(hr);
      const mm = Math.round((hr - hh) * 60) % 60;
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    };

    const core = {
      ...base,
      avg_wind_speed_ms: wind,
      gust_wind_speed_ms: Number((wind * 1.35).toFixed(1)),
      wave_height_m: wave,
      weather_code: dayWindScale < 0.75 ? 'clear' : base.weather_code,
      weather_label: dayWindScale < 0.75 ? '晴時多雲' : base.weather_label
    };
    const hourlySlots = buildHourlySlots(core, beach.tidal_range_m, h1);
    const morningSlot = hourlySlots.find((s) => s.start_hour === 6) || hourlySlots[2];

    const schedule = [
      { type: 'low', time: fmt(l1), height_m: -halfAmp },
      { type: 'high', time: fmt(h1), height_m: halfAmp },
      { type: 'low', time: fmt(l2), height_m: -halfAmp },
      { type: 'high', time: fmt(h2), height_m: halfAmp }
    ].sort((a, b) => a.time.localeCompare(b.time));

    result[beach.id] = {
      ...core,
      tide_summary: `滿潮 ${fmt(h1)} / ${fmt(h2)}・乾潮 ${fmt(l1)} / ${fmt(l2)}`,
      tide_level_range_m: `-${halfAmp.toFixed(1)}m ~ +${halfAmp.toFixed(1)}m`,
      current_tide_m: morningSlot.tide_height_m,
      tide_schedule: schedule,
      hourly_slots: hourlySlots,
      assessment_date: assessmentDate
    };
  }
  return result;
}

/**
 * 抓取今日＋未來 6 日（共 7 天）× 21 段海岸完整海氣象資料（6 縣市 CWA + 分區浮標 + 動態潮汐）
 */
export async function fetch7DayWeatherForBeaches(beaches, startDate, apiKey) {
  const dates = Array.from({ length: 7 }, (_, i) => addDaysToDateStr(startDate, i));

  if (!apiKey) {
    return {
      dataSource: 'mock_simulation',
      status: 'fallback',
      note: '尚未設定 CWA_API_KEY，目前使用符合氣象署格式之 21 段海岸 7 日推演資料。',
      days: dates.map((d, idx) => ({
        date: d,
        weatherByBeach: generateMockWeatherForBeaches(beaches, d, idx)
      }))
    };
  }

  try {
    const tideLocations = [...new Set(beaches.map((b) => b.cwa_mapping?.tide_station).filter(Boolean))].join(',');
    const targetKeySet = new Set(
      beaches.map((b) => `${b.cwa_mapping?.forecast_county || ''}|${b.cwa_mapping?.forecast_township || ''}`)
    );

    const [countyResults, buoyRes, tideRes] = await Promise.all([
      Promise.allSettled(COUNTY_WEEKLY_DATASETS.map((ds) => fetchCwaJson(ds, apiKey))),
      fetchCwaJson('O-B0075-001', apiKey).catch(() => null),
      fetchCwaJson('F-A0021-001', apiKey, { LocationName: tideLocations }).catch(() => null)
    ]);

    // 1. 解析 6 縣市 7 日鄉鎮預報（以「縣市|鄉鎮」為 key 避免重名，如北區、中正區）
    const weeklyForecast = {};
    for (const settled of countyResults) {
      if (settled.status !== 'fulfilled') continue;
      const locGroup = settled.value?.records?.Locations?.[0];
      const countyName = locGroup?.LocationsName || '';
      const locs = locGroup?.Location || [];
      for (const loc of locs) {
        const townName = loc.LocationName;
        const compositeKey = `${countyName}|${townName}`;
        if (!targetKeySet.has(compositeKey)) continue;

        weeklyForecast[compositeKey] = {};
        const els = loc.WeatherElement || [];
        const findEl = (elName) => els.find((e) => e.ElementName === elName)?.Time || [];

        const wxTimes = findEl('天氣現象');
        const wsTimes = findEl('風速');
        const wdTimes = findEl('風向');
        const popTimes = findEl('12小時降雨機率');

        for (const dateStr of dates) {
          const pickForDate = (arr) => {
            const matches = arr.filter((t) => (t.StartTime || '').startsWith(dateStr));
            return matches.find((t) => (t.StartTime || '').includes('T06:00')) || matches[0] || arr[0];
          };
          const valOf = (t) => {
            const ev = t?.ElementValue?.[0];
            return ev ? Object.values(ev)[0] : null;
          };

          const wx = String(valOf(pickForDate(wxTimes)) || '多雲');
          const wsRaw = valOf(pickForDate(wsTimes));
          const windSpeed = parseFloat(String(wsRaw || '6.5')) || 6.5;
          const windDir = String(valOf(pickForDate(wdTimes)) || '東北風');
          const popRaw = valOf(pickForDate(popTimes));
          const pop = parseFloat(String(popRaw || '10')) || 10;

          weeklyForecast[compositeKey][dateStr] = { wx, windSpeed, windDir, pop };
        }
      }
    }

    if (Object.keys(weeklyForecast).length === 0) {
      throw new Error('無法從 CWA 6 縣市 7 日預報解析鄉鎮資料');
    }

    // 2. 擷取各分區浮標即時浪高 Map（新竹 46757B / 富貴角 C6AH2 / 龍洞 46694A / 龜山島 WRA007 / 蘇澳 C6U01）
    const buoyWaveById = {};
    const seaObs = buoyRes?.Records?.SeaSurfaceObs || buoyRes?.records?.SeaSurfaceObs;
    const stations = seaObs?.Location || [];
    for (const st of stations) {
      const sid = st.Station?.StationID;
      if (!sid) continue;
      const obsList = st?.StationObsTimes?.StationObsTime || [];
      for (let i = obsList.length - 1; i >= 0; i -= 1) {
        const w = parseFloat(obsList[i]?.WeatherElements?.WaveHeight);
        if (!Number.isNaN(w) && w > 0) {
          buoyWaveById[sid] = Number(w.toFixed(2));
          break;
        }
      }
    }
    const resolveBuoyWave = (preferredId, zone) => {
      if (preferredId && buoyWaveById[preferredId] !== undefined) return buoyWaveById[preferredId];
      const fallbackOrder =
        zone === 'yilan'
          ? ['WRA007', 'C6U01', '46694A', 'C6AH2', '46757B']
          : zone === 'keelung_ne' || zone === 'north_coast'
            ? ['46694A', 'C6AH2', 'WRA007', '46757B']
            : ['46757B', 'C6AH2', '46694A'];
      for (const sid of fallbackOrder) {
        if (buoyWaveById[sid] !== undefined) return buoyWaveById[sid];
      }
      return null;
    };

    // 3. 擷取未來 7 日各站每日精確滿潮與乾潮時刻與高度
    const tideByStationDate = {};
    const forecasts = tideRes?.records?.TideForecasts || [];
    for (const tf of forecasts) {
      const locName = tf.Location?.LocationName;
      if (!locName) continue;
      tideByStationDate[locName] = {};
      for (const d of tf.Location?.TimePeriods?.Daily || []) {
        if (!d.Date || !d.Time) continue;
        tideByStationDate[locName][d.Date] = d.Time.map((t) => ({
          type: t.Tide === '滿潮' ? 'high' : 'low',
          time: (t.DateTime || '').slice(11, 16),
          height_m: Number(((parseFloat(t.TideHeights?.AboveTWVD) || 0) / 100).toFixed(2))
        })).sort((a, b) => a.time.localeCompare(b.time));
      }
    }

    // 4. 組合 7 天 × 21 段海灘完整海氣象資料
    const days = dates.map((dateStr, dayIdx) => {
      const fallbackMock = generateMockWeatherForBeaches(beaches, dateStr, dayIdx);
      const weatherByBeach = {};

      for (const beach of beaches) {
        const key = `${beach.cwa_mapping?.forecast_county || ''}|${beach.cwa_mapping?.forecast_township || ''}`;
        const tw = weeklyForecast[key]?.[dateStr];
        const base = fallbackMock[beach.id];
        const wxLabel = tw?.wx || base.weather_label;
        const wxCode = mapWeatherTextToCode(wxLabel);
        const windSpeed = tw?.windSpeed ?? base.avg_wind_speed_ms;
        const windDirDeg = tw?.windDir ? parseWindDirDeg(tw.windDir) : base.wind_dir_deg;
        const hasLightning = wxLabel.includes('雷');
        const rainfallMm = tw?.pop >= 70 ? 8.0 : tw?.pop >= 40 ? 2.5 : 0.0;
        const visibilityKm = wxCode === 'fog' ? 1.2 : wxCode === 'heavy_rain' ? 2.5 : wxCode === 'rain' ? 5.5 : 10.0;
        const regionalBuoyM = dayIdx === 0 ? resolveBuoyWave(beach.cwa_mapping?.buoy_id, beach.zone) : null;
        const waveHeightM = regionalBuoyM !== null ? regionalBuoyM : estimateWaveFromWind(windSpeed);

        const schedule = tideByStationDate[beach.cwa_mapping?.tide_station]?.[dateStr] || base.tide_schedule;
        const highs = schedule.filter((s) => s.type === 'high');
        const lows = schedule.filter((s) => s.type === 'low');
        const tideSummary =
          highs.length > 0 && lows.length > 0
            ? `滿潮 ${highs.map((h) => h.time).join(' / ')}・乾潮 ${lows.map((l) => l.time).join(' / ')}`
            : base.tide_summary;
        const heights = schedule.map((s) => s.height_m);
        const minH = heights.length ? Math.min(...heights) : -(beach.tidal_range_m / 2);
        const maxH = heights.length ? Math.max(...heights) : beach.tidal_range_m / 2;
        const firstHighHour = highs[0]?.time
          ? parseInt(highs[0].time.slice(0, 2), 10) + parseInt(highs[0].time.slice(3, 5), 10) / 60
          : 10.0;

        const core = {
          weather_code: wxCode,
          weather_label: wxLabel,
          visibility_km: visibilityKm,
          rainfall_mm_hr: rainfallMm,
          has_lightning: hasLightning,
          avg_wind_speed_ms: Number(windSpeed.toFixed(1)),
          gust_wind_speed_ms: Number((windSpeed * 1.35).toFixed(1)),
          wind_dir_deg: windDirDeg,
          wave_height_m: waveHeightM
        };

        const hourlySlots = buildHourlySlots(core, maxH - minH || beach.tidal_range_m, firstHighHour);
        const morningSlot = hourlySlots.find((s) => s.start_hour === 6) || hourlySlots[2];

        weatherByBeach[beach.id] = {
          ...core,
          tide_summary: tideSummary,
          tide_level_range_m: `${minH >= 0 ? '+' : ''}${minH.toFixed(1)}m ~ +${maxH.toFixed(1)}m`,
          current_tide_m: morningSlot.tide_height_m,
          tide_schedule: schedule,
          hourly_slots: hourlySlots,
          assessment_date: dateStr
        };
      }

      return { date: dateStr, weatherByBeach };
    });

    return {
      dataSource: 'cwa_opendata',
      status: 'success',
      note: '已連線中央氣象署 Open Data API（6 縣市預報＋分區浮標＋潮汐）更新 21 段海岸 7 日資料。',
      days
    };
  } catch (err) {
    return {
      dataSource: 'mock_simulation',
      status: 'fallback',
      note: `中央氣象署 API 連線異常（${err.message}），已啟用 21 段海岸 7 日備援推演資料。`,
      days: dates.map((d, idx) => ({
        date: d,
        weatherByBeach: generateMockWeatherForBeaches(beaches, d, idx)
      }))
    };
  }
}

export async function fetchWeatherForBeaches(beaches, assessmentDate, apiKey) {
  const res = await fetch7DayWeatherForBeaches(beaches, assessmentDate, apiKey);
  return {
    dataSource: res.dataSource,
    status: res.status,
    note: res.note,
    weatherByBeach: res.days[0].weatherByBeach
  };
}
