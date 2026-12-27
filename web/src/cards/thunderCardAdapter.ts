import type { Coast, ForecastDay, WeatherCard } from '../vendor/thunder-card/card-preview.mjs';
import type { DailyCardsSnapshot, HukouWeatherCardData, TrendDayPoint } from './types';

export interface ThunderCardMapAttachment {
  src: string;
  label?: string;
  source?: string;
}

export interface ThunderCardEditorialOverrides {
  /** 選定的預報日期索引（0 = 今日，對應 trend_6d[index]） */
  selectedDayIndex?: number;
  /** 科長手動修改之綜合研判（每項一行）；undefined 表示沿用網站原文字或引擎自動摘要 */
  notes?: string[];
  /** 科長手動修改之一句提醒；undefined 表示沿用網站原提醒或引擎自動摘要 */
  takeaway?: string;
  /** 右下角署名（預設沿用網站落款；空字串表示隱藏） */
  signature?: string;
  /** 自訂標題（預設「每日天氣資訊」） */
  title?: string;
  /** 使用者已取得授權或本機上傳之補充圖資（最多 4 張） */
  maps?: ThunderCardMapAttachment[];
}

/**
 * 將含時區的時間戳轉為台灣當地（Asia/Taipei）日期與時間；
 * 若傳入純日期 YYYY-MM-DD 則原樣保留，避免 UTC 切日錯誤。
 */
export function toTaipeiDateParts(input: string | null | undefined): {
  date: string;
  time: string;
  display: string;
} | null {
  const raw = String(input ?? '').trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return { date: raw, time: '', display: '' };
  }

  // 僅在確認含時區偏移（Z 或 +HH:MM / -HH:MM）時進行時區換算
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    const plainDate = raw.match(/^(\d{4}-\d{2}-\d{2})/);
    if (plainDate) {
      const plainTime = raw.match(/(\d{2}:\d{2})/);
      return {
        date: plainDate[1],
        time: plainTime ? plainTime[1] : '',
        display: plainTime ? `${plainDate[1].replace(/-/g, '/')} ${plainTime[1]}` : ''
      };
    }
    return null;
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;

  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
      .formatToParts(parsed)
      .map((p) => [p.type, p.value])
  );
  const hour = parts.hour === '24' ? '00' : parts.hour;
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  const time = `${hour}:${parts.minute}`;
  return {
    date,
    time,
    display: `${parts.year}/${parts.month}/${parts.day} ${time}`
  };
}

/**
 * 嚴格數字讀取：保留 0，空字串 / null / undefined 轉為 null（絕不對空字串呼叫 Number()）
 */
export function parseOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return null;
  return num;
}

/**
 * 將網站 HHMM（例如 "0638"、"1300"）或 HH:mm 標準化為 24 小時制 "HH:mm"
 */
export function normalizeClock(raw: string | null | undefined): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const colonMatch = s.match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  if (colonMatch) return `${colonMatch[1]}:${colonMatch[2]}`;
  const compactMatch = s.match(/^([01]\d|2[0-3])([0-5]\d)$/);
  if (compactMatch) return `${compactMatch[1]}:${compactMatch[2]}`;
  return null;
}

/**
 * 解析風向與蒲福風力級（例如 "東北 5級" -> { windDirection: "東北", windLevel: 5 }），
 * 絕不以風速（m/s）充當風力級。
 */
export function parseWindText(windText: string | null | undefined): {
  windDirection: string;
  windLevel: number | null;
} {
  const s = String(windText ?? '').trim();
  if (!s) return { windDirection: '', windLevel: null };
  const dirMatch = s.match(/^(東北|東南|西南|西北|偏北|偏東|偏南|偏西|北|東|南|西)/);
  const levelMatch = s.match(/(\d+(?:\.\d+)?)\s*級/);
  const level = levelMatch ? parseOptionalNumber(levelMatch[1]) : null;
  return {
    windDirection: dirMatch ? dirMatch[1] : '',
    windLevel: level !== null && level >= 0 && level <= 17 ? Math.round(level) : null
  };
}

/**
 * 將網站既有的中暑危險係數等級對應至 ThunderCard tone（不自行重訂門檻）
 */
function mapHeatTone(level: string | undefined): '' | 'safe' | 'caution' | 'danger' {
  if (level === 'safe') return 'safe';
  if (level === 'watch' || level === 'caution') return 'caution';
  if (level === 'danger') return 'danger';
  return '';
}

function cleanSourceNote(sourceNote: string | null | undefined): string {
  return String(sourceNote ?? '')
    .replace(/^資料來源[：:]\s*/u, '')
    .trim();
}

function toForecastDay(day: TrendDayPoint): ForecastDay {
  const dateParts = toTaipeiDateParts(day.date);
  if (!dateParts) {
    throw new Error(`預報日期格式無效：${String(day.date)}`);
  }
  return {
    date: dateParts.date,
    condition: String(day.weather_label ?? '').trim(),
    low: parseOptionalNumber(day.temp_min),
    high: parseOptionalNumber(day.temp_max),
    rain: parseOptionalNumber(day.rain_prob)
  };
}

function buildCoastForDay(
  weather: HukouWeatherCardData,
  isPrimaryToday: boolean
): Coast {
  // 桃園觀音日出與高潮僅對應今日實際取得之觀音資料；非今日預報無觀音潮汐時不捏造，明確留空讓引擎標示資料不足
  if (!isPrimaryToday || !weather.guanyin_sun_tide) {
    return {
      location: '桃園觀音',
      sunrise: null,
      highTides: []
    };
  }
  const sunrise = normalizeClock(weather.guanyin_sun_tide.sunrise);
  const highTides = (weather.guanyin_sun_tide.high_tides || [])
    .map((t) => normalizeClock(t))
    .filter((t): t is string => t !== null)
    .slice(0, 4);

  return {
    location: '桃園觀音',
    sunrise,
    highTides
  };
}

/**
 * 網站實際資料 -> ThunderCard 標準輸入（純函式，零副作用，可供單元測試）
 */
export function toWeatherCard(
  snapshot: Pick<DailyCardsSnapshot, 'generated_at' | 'default_footer' | 'hukou_weather'>,
  overrides: ThunderCardEditorialOverrides = {}
): WeatherCard {
  const weather = snapshot?.hukou_weather;
  if (!weather) {
    throw new Error('尚未取得新竹湖口氣象資料。');
  }

  const location = String(weather.location ?? '').trim();
  if (!location) {
    throw new Error('缺少氣象地點名稱。');
  }

  const rawTrend = Array.isArray(weather.trend_6d) ? weather.trend_6d : [];
  const sortedForecast = [...rawTrend]
    .map(toForecastDay)
    .sort((a, b) => a.date.localeCompare(b.date));

  const dayIndex = Math.max(0, Math.min(overrides.selectedDayIndex ?? 0, Math.max(0, sortedForecast.length - 1)));
  const isToday = dayIndex === 0;
  const selectedForecast = sortedForecast[dayIndex] ?? null;

  const updatedParts = toTaipeiDateParts(snapshot.generated_at);
  const cardDate = selectedForecast?.date ?? updatedParts?.date ?? '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(cardDate)) {
    throw new Error('無法確認台灣當地預報日期。');
  }

  const low = isToday ? parseOptionalNumber(weather.temp_min) : selectedForecast?.low ?? null;
  const high = isToday ? parseOptionalNumber(weather.temp_max) : selectedForecast?.high ?? null;
  const rain = isToday ? parseOptionalNumber(weather.rain_prob_pct) : selectedForecast?.rain ?? null;
  const condition = isToday
    ? String(weather.condition ?? '').trim()
    : selectedForecast?.condition ?? '';

  // 非今日預報目前無逐日體感、濕度、風力與中暑係數來源，誠實傳 null / ""，絕不捏造或沿用今日數值
  const feelsLow = isToday ? parseOptionalNumber(weather.apparent_min) : null;
  const feelsHigh = isToday ? parseOptionalNumber(weather.apparent_max) : null;
  const humidity = isToday ? parseOptionalNumber(weather.humidity_pct) : null;
  const wind = isToday ? parseWindText(weather.wind_text) : { windDirection: '', windLevel: null };
  const windSpeed = isToday ? parseOptionalNumber(weather.wind_ms) : null;

  const heat =
    isToday && weather.heat_danger
      ? {
          index: parseOptionalNumber(weather.heat_danger.index),
          label: String(weather.heat_danger.label ?? '').trim(),
          tone: mapHeatTone(weather.heat_danger.level)
        }
      : null;

  const forecastSlice = sortedForecast.slice(dayIndex, dayIndex + 7);

  // 手動編修優先；未手動覆寫時，今日沿用原站研判，切換其他日期則回傳空陣列／空字串交由 ThunderCard.analyze 自動摘要
  const notes =
    overrides.notes !== undefined
      ? overrides.notes.map((line) => line.trim()).filter(Boolean).slice(0, 8)
      : isToday && Array.isArray(weather.analysis_points)
        ? weather.analysis_points.map((line) => String(line).trim()).filter(Boolean).slice(0, 8)
        : [];

  const takeaway =
    overrides.takeaway !== undefined
      ? overrides.takeaway.trim()
      : isToday
        ? String(weather.headline_tip ?? '').trim()
        : '';

  const maps = (overrides.maps || [])
    .filter((m) => m && typeof m.src === 'string' && m.src.trim().length > 0)
    .slice(0, 4)
    .map((m) => ({
      src: m.src.trim(),
      label: String(m.label ?? '').trim(),
      source: String(m.source ?? '').trim()
    }));

  const signature =
    overrides.signature !== undefined
      ? overrides.signature.trim()
      : String(snapshot.default_footer ?? '迅雷部隊關心您').trim();

  return {
    date: cardDate,
    title: overrides.title !== undefined ? overrides.title.trim() : '每日天氣資訊',
    signature,
    location,
    condition,
    low,
    high,
    feelsLow,
    feelsHigh,
    rain,
    humidity,
    windDirection: wind.windDirection,
    windLevel: wind.windLevel,
    windSpeed,
    heat,
    coast: buildCoastForDay(weather, isToday),
    region: forecastSlice.length > 0 ? '北部' : '',
    forecast: forecastSlice,
    notes,
    takeaway,
    source: cleanSourceNote(weather.source_note),
    updatedAt: updatedParts?.display ?? '',
    maps
  };
}
