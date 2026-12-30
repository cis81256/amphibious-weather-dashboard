import type { HukouWeatherCardData, TrendDayPoint } from './types';

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

const WMO_ZH: Record<number, string> = {
  0: '晴',
  1: '晴時多雲',
  2: '多雲時晴',
  3: '陰天',
  45: '有霧',
  48: '濃霧',
  51: '微毛毛雨',
  53: '毛毛雨',
  55: '陣毛毛雨',
  61: '短暫陣雨',
  63: '陰有雨',
  65: '大雨',
  80: '局部短暫陣雨',
  81: '陣雨',
  82: '強陣雨',
  95: '雷陣雨'
};

export interface LiveWeatherRefreshResult {
  generated_at: string;
  display_time: string;
  roc_date: string;
  roc_date_with_day: string;
  month_day_label: string;
  hukou_weather: HukouWeatherCardData;
}

function getTaipeiNow() {
  const now = new Date();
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
  const m = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
  const year = Number(m.year);
  const month = Number(m.month);
  const day = Number(m.day);
  const hour = Number(m.hour === '24' ? '0' : m.hour);
  const dateStr = `${m.year}-${m.month}-${m.day}`;
  const weekdayIdx = new Date(`${dateStr}T12:00:00+08:00`).getDay();
  const rocYear = year - 1911;
  return {
    iso: `${dateStr}T${String(hour).padStart(2, '0')}:${m.minute}:${m.second}+08:00`,
    dateStr,
    rocDate: `${rocYear}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}.`,
    rocDateWithDay: `${rocYear}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}.(${WEEKDAYS_ZH[weekdayIdx]})`,
    monthDayLabel: `${month}月${day}日(${WEEKDAYS_ZH[weekdayIdx]})`,
    displayTime: `${dateStr} ${String(hour).padStart(2, '0')}:${m.minute} UTC+8`
  };
}

/**
 * 判斷靜態快照是否已過時（非台灣今日日期，或距今超過 maxAgeMinutes 分鐘）
 */
export function isWeatherSnapshotStale(generatedAtIso: string | undefined, maxAgeMinutes = 30): boolean {
  if (!generatedAtIso) return true;
  const parsed = new Date(generatedAtIso);
  if (Number.isNaN(parsed.getTime())) return true;
  const nowTp = getTaipeiNow();
  const snapDateTp = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(parsed);
  if (snapDateTp !== nowTp.dateStr) return true;
  const ageMs = Date.now() - parsed.getTime();
  return ageMs > maxAgeMinutes * 60 * 1000;
}

function windDirToZh(deg: number): string {
  const dirs = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return dirs[idx] || '東北';
}

function msToBeaufort(ms: number): number {
  const thresholds = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  for (let i = 0; i < thresholds.length; i += 1) {
    if (ms < thresholds[i]) return i;
  }
  return 12;
}

function calcHeatDanger(tempMaxC: number, humidityPct: number): HukouWeatherCardData['heat_danger'] {
  const raw = Math.round(tempMaxC + humidityPct * 0.1);
  if (raw >= 40) return { index: raw, level: 'danger', label: '危險' };
  if (raw >= 35) return { index: raw, level: 'caution', label: '警戒' };
  if (raw >= 30) return { index: raw, level: 'watch', label: '注意' };
  return { index: raw, level: 'safe', label: '安全' };
}

function parseHhmmToMin(hhmm: string): number | null {
  const clean = hhmm.replace(':', '').trim();
  const h = Number(clean.slice(0, 2));
  const m = Number(clean.slice(2, 4));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function minToHhmm(totalMin: number): string {
  const wrapped = ((totalMin % 1440) + 1440) % 1440;
  return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}${String(wrapped % 60).padStart(2, '0')}`;
}

function computeSunTideOverlap(sunriseHhmm: string, highTideHhmms: string[]) {
  const srMin = parseHhmmToMin(sunriseHhmm);
  if (srMin === null) {
    return { sunrise_window: '—', high_tide_windows: [] as string[], overlap_text: '資料不足' };
  }
  const srStart = srMin + 60;
  const srEnd = srMin + 180;
  const highTideWindows: string[] = [];
  const overlaps: string[] = [];

  for (const ht of highTideHhmms) {
    const htMin = parseHhmmToMin(ht);
    if (htMin === null) continue;
    const wStart = htMin - 180;
    const wEnd = htMin - 120;
    highTideWindows.push(`${minToHhmm(wStart)}～${minToHhmm(wEnd)}`);
    const ovStart = Math.max(srStart, wStart);
    const ovEnd = Math.min(srEnd, wEnd);
    if (ovEnd > ovStart) {
      overlaps.push(`${minToHhmm(ovStart)}～${minToHhmm(ovEnd)}`);
    }
  }

  return {
    sunrise_window: `${minToHhmm(srStart)}～${minToHhmm(srEnd)}`,
    high_tide_windows: highTideWindows,
    overlap_text: overlaps.length > 0 ? overlaps.join('、') : highTideHhmms.length === 0 ? '資料不足' : '無'
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * 瀏覽器端直接即時抓取 Open-Meteo 新竹湖口氣象 ＋ 桃園觀音日出與高潮（0 秒延遲，不等 GitHub Actions 排程）
 */
export async function fetchLiveHukouWeather(): Promise<LiveWeatherRefreshResult> {
  const tp = getTaipeiNow();

  const hukouQs = new URLSearchParams({
    latitude: '24.901',
    longitude: '121.044',
    hourly:
      'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,wind_direction_10m,weather_code',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,precipitation_probability_max,sunrise,sunset',
    wind_speed_unit: 'ms',
    forecast_days: '7',
    timezone: 'Asia/Taipei'
  });

  const guanyinSunQs = new URLSearchParams({
    latitude: '25.0564',
    longitude: '121.0866',
    daily: 'sunrise,sunset',
    forecast_days: '2',
    timezone: 'Asia/Taipei'
  });

  const guanyinMarineQs = new URLSearchParams({
    latitude: '25.07',
    longitude: '121.05',
    hourly: 'sea_level_height_msl',
    forecast_days: '2',
    timezone: 'Asia/Taipei'
  });

  const [hukouRes, guanyinSunRes, guanyinMarineRes] = await Promise.all([
    fetchJsonWithTimeout(`https://api.open-meteo.com/v1/forecast?${hukouQs}`),
    fetchJsonWithTimeout(`https://api.open-meteo.com/v1/forecast?${guanyinSunQs}`),
    fetchJsonWithTimeout(`https://marine-api.open-meteo.com/v1/marine?${guanyinMarineQs}`).catch(() => null)
  ]);

  const hourly = hukouRes.hourly || {};
  const daily = hukouRes.daily || {};
  const times: string[] = hourly.time || [];

  const todayIndices: number[] = [];
  const daytimeIndices: number[] = [];
  times.forEach((t, i) => {
    if (t.startsWith(tp.dateStr)) {
      todayIndices.push(i);
      const hh = Number(t.slice(11, 13));
      if (hh >= 6 && hh <= 18) daytimeIndices.push(i);
    }
  });
  const useIdx = daytimeIndices.length ? daytimeIndices : todayIndices.length ? todayIndices : [0];

  const temps = todayIndices.map((i) => Number(hourly.temperature_2m?.[i] ?? 20));
  const appTemps = todayIndices.map((i) => Number(hourly.apparent_temperature?.[i] ?? 20));
  const hums = useIdx.map((i) => Number(hourly.relative_humidity_2m?.[i] ?? 75));
  const winds = useIdx.map((i) => Number(hourly.wind_speed_10m?.[i] ?? 3));
  const wdirs = useIdx.map((i) => Number(hourly.wind_direction_10m?.[i] ?? 45));
  const rainProbs = useIdx.map((i) => Number(hourly.precipitation_probability?.[i] ?? 0));

  const tempMin = Math.round(daily.temperature_2m_min?.[0] ?? Math.min(...temps));
  const tempMax = Math.round(daily.temperature_2m_max?.[0] ?? Math.max(...temps));
  const appMin = Math.round(daily.apparent_temperature_min?.[0] ?? Math.min(...appTemps));
  const appMax = Math.round(daily.apparent_temperature_max?.[0] ?? Math.max(...appTemps));
  const avgHum = Math.round(hums.reduce((a, b) => a + b, 0) / Math.max(1, hums.length));
  const maxWindMs = Math.round(Math.max(...winds) * 10) / 10;
  const avgWindDir = Math.round(wdirs.reduce((a, b) => a + b, 0) / Math.max(1, wdirs.length));
  const windDirZh = windDirToZh(avgWindDir);
  const beaufort = msToBeaufort(maxWindMs);
  const rainProbMax = Math.round(Math.max(Number(daily.precipitation_probability_max?.[0] ?? 0), ...rainProbs));
  const wmoCode = Number(daily.weather_code?.[0] ?? 2);
  const weatherLabel = WMO_ZH[wmoCode] || '多雲';
  const heatDanger = calcHeatDanger(tempMax, avgHum);

  // 桃園觀音日出
  const sunriseIso: string = guanyinSunRes?.daily?.sunrise?.[0] || '';
  const sunriseHhmm = sunriseIso ? sunriseIso.slice(11, 16).replace(':', '') : '';

  // 桃園觀音當日高潮
  const highTides: string[] = [];
  if (guanyinMarineRes?.hourly?.sea_level_height_msl) {
    const mt: string[] = guanyinMarineRes.hourly.time || [];
    const ml: number[] = guanyinMarineRes.hourly.sea_level_height_msl || [];
    for (let i = 1; i < ml.length - 1; i += 1) {
      if (mt[i]?.startsWith(tp.dateStr) && ml[i] > ml[i - 1] && ml[i] >= ml[i + 1]) {
        highTides.push(mt[i].slice(11, 16).replace(':', ''));
      }
    }
  }
  const sunTide = computeSunTideOverlap(sunriseHhmm, highTides.slice(0, 4));

  // 北部 6 日預報
  const days6: TrendDayPoint[] = [];
  const dTimes: string[] = daily.time || [];
  for (let i = 0; i < Math.min(6, dTimes.length); i += 1) {
    const dt = dTimes[i];
    const wd = WEEKDAYS_ZH[new Date(`${dt}T12:00:00+08:00`).getDay()];
    days6.push({
      date: dt,
      label: `${Number(dt.slice(5, 7))}/${Number(dt.slice(8, 10))}`,
      weekday: wd,
      temp_min: Math.round(Number(daily.temperature_2m_min?.[i] ?? 15)),
      temp_max: Math.round(Number(daily.temperature_2m_max?.[i] ?? 22)),
      rain_prob: Math.round(Number(daily.precipitation_probability_max?.[i] ?? 0)),
      rain_mm: Math.round(Number(daily.precipitation_sum?.[i] ?? 0) * 10) / 10,
      weather_label: WMO_ZH[Number(daily.weather_code?.[i] ?? 2)] || '多雲'
    });
  }

  const diurnal = tempMax - tempMin;
  const rainyDays = days6.slice(1, 5).filter((d) => d.rain_prob >= 45 || d.rain_mm >= 3);
  const coldestDay = days6.reduce((min, d) => (d.temp_min < min.temp_min ? d : min), days6[0]);

  const analysisPoints = [
    `今（${Number(tp.dateStr.slice(8, 10))}）日新竹湖口地區${weatherLabel}，氣溫 ${tempMin}～${tempMax}°C（體感 ${appMin}～${appMax}°C），${diurnal >= 7 ? '日夜溫差偏大，早晚請注意保暖' : '早晚偏涼，請依操課環境適時添減衣物'}。`,
    rainyDays.length > 0
      ? `未來一週以 ${rainyDays.map((d) => `${d.label}(${d.weekday})`).join('、')} 水氣偏多、降雨機率較高（最高 ${Math.max(...rainyDays.map((d) => d.rain_prob))}%），戶外訓練請預作防雨準備。`
      : `未來 5 日整體水氣偏少、降雨機率偏低，天候相對穩定，有利戶外勤務與訓練推展。`,
    coldestDay.temp_min <= 14
      ? `受冷空氣影響，${coldestDay.label}(${coldestDay.weekday})前後清晨低溫下探 ${coldestDay.temp_min}°C；本日桃園觀音日照潮汐重疊時段為「${sunTide.overlap_text}」。`
      : `未來一週低溫約維持 ${coldestDay.temp_min}°C 以上，氣溫變化平緩；本日桃園觀音日照潮汐重疊時段為「${sunTide.overlap_text}」。`
  ];

  const headlineTip =
    coldestDay.temp_min <= 14
      ? `早晚注意保暖｜${coldestDay.label}前後低溫下探 ${coldestDay.temp_min}°C`
      : rainyDays.length > 0
        ? `留意降雨變化｜${rainyDays[0].label}(${rainyDays[0].weekday})起水氣增加`
        : `天候相對穩定｜日夜溫差 ${diurnal}°C 注意添衣`;

  return {
    generated_at: tp.iso,
    display_time: tp.displayTime,
    roc_date: tp.rocDate,
    roc_date_with_day: tp.rocDateWithDay,
    month_day_label: tp.monthDayLabel,
    hukou_weather: {
      location: '新竹湖口',
      date_label: tp.monthDayLabel,
      roc_date: tp.rocDate,
      condition: weatherLabel,
      temp_min: tempMin,
      temp_max: tempMax,
      apparent_min: appMin,
      apparent_max: appMax,
      wind_text: `${windDirZh} ${beaufort}級`,
      wind_ms: maxWindMs,
      rain_prob_pct: rainProbMax,
      humidity_pct: avgHum,
      heat_danger: heatDanger,
      guanyin_sun_tide: {
        sunrise: sunriseHhmm,
        sunrise_window: sunTide.sunrise_window,
        high_tides: highTides.slice(0, 4),
        high_tide_windows: sunTide.high_tide_windows,
        overlap_text: sunTide.overlap_text
      },
      trend_6d: days6,
      analysis_points: analysisPoints,
      headline_tip: headlineTip,
      source_note: '資料來源：Open-Meteo 即時直連（新竹湖口／桃園觀音實測預報）'
    }
  };
}
