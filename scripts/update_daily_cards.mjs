/**
 * 每日圖卡產製資料引擎（純 Node.js 22 ESM，零外部依賴）
 * 產出 web/public/data/daily_cards.json，供前端「每日圖卡」固定模板直接渲染與一鍵匯出 9:16 PNG：
 * 1. 新竹湖口一日天氣概述（Open-Meteo 湖口＋桃園觀音日出潮汐重疊＋國軍中暑危險係數＋北臺 6 日趨勢）
 * 2. 國際軍事新聞（USNI / Defense News / Breaking Defense / Naval News / Google News 繁中軍事 ＋ 本站國防部 06:00 動態）
 * 3. 共情／敵情研析專題（中國國防部／解放軍公開新聞 RSS ＋ 本站近 30 日國防部專案通報與異常警巡對照）
 *
 * 若於 GitHub Secrets 或環境變數提供 GEMINI_API_KEY，將自動呼叫 Gemini Interactions API (gemini-helium)
 * 產出符合國軍幕僚規範之繁中摘要與情報研析；未提供金鑰時自動降級為純 RSS 規則整理，永不中斷。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadProtectedSnapshot, uploadProtectedSnapshot } from './lib/intelIngestClient.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const LOCAL_CACHE_DIR = path.join(ROOT_DIR, '.local_cache');
const OSINT_SNAPSHOT_PATH = path.join(LOCAL_CACHE_DIR, 'osint_snapshot.json');
const MND_LEDGER_PATH = path.join(LOCAL_CACHE_DIR, 'mnd_ledger.json');
const PUBLIC_WEATHER_OUTPUT_PATH = path.join(ROOT_DIR, 'web', 'public', 'data', 'weather_card.json');
const PROTECTED_INTEL_CACHE_PATH = path.join(LOCAL_CACHE_DIR, 'intel_cards.json');

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

const WMO_ZH = {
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
  const weekdayIdx = new Date(`${m.year}-${m.month}-${m.day}T12:00:00+08:00`).getDay();
  const rocYear = year - 1911;
  return {
    iso: `${m.year}-${m.month}-${m.day}T${String(hour).padStart(2, '0')}:${m.minute}:${m.second}+08:00`,
    dateStr: `${m.year}-${m.month}-${m.day}`,
    rocDate: `${rocYear}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}.`,
    rocDateWithDay: `${rocYear}.${String(month).padStart(2, '0')}.${String(day).padStart(2, '0')}.(${WEEKDAYS_ZH[weekdayIdx]})`,
    monthDayLabel: `${month}月${day}日(${WEEKDAYS_ZH[weekdayIdx]})`,
    weekday: WEEKDAYS_ZH[weekdayIdx],
    displayTime: `${m.year}-${m.month}-${m.day} ${String(hour).padStart(2, '0')}:${m.minute} UTC+8`
  };
}

function windDirToZh(deg) {
  const dirs = ['北', '東北', '東', '東南', '南', '西南', '西', '西北'];
  const idx = Math.round(((Number(deg) % 360) / 45)) % 8;
  return dirs[idx] || '東北';
}

function msToBeaufort(ms) {
  const thresholds = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  for (let i = 0; i < thresholds.length; i += 1) {
    if (ms < thresholds[i]) return i;
  }
  return 12;
}

/**
 * 國軍中暑危險係數公式：室外最高氣溫(°C) + 相對濕度(%) × 0.1
 */
function calcHeatDanger(tempMaxC, humidityPct) {
  const raw = Math.round(tempMaxC + humidityPct * 0.1);
  if (raw >= 40) return { index: raw, level: 'danger', label: '危險' };
  if (raw >= 35) return { index: raw, level: 'caution', label: '警戒' };
  if (raw >= 30) return { index: raw, level: 'watch', label: '注意' };
  return { index: raw, level: 'safe', label: '安全' };
}

function parseHhmmToMin(hhmm) {
  const clean = String(hhmm).replace(':', '').trim();
  const h = Number(clean.slice(0, 2));
  const m = Number(clean.slice(2, 4));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function minToHhmm(totalMin) {
  const wrapped = ((totalMin % 1440) + 1440) % 1440;
  const h = Math.floor(wrapped / 60);
  const m = wrapped % 60;
  return `${String(h).padStart(2, '0')}${String(m).padStart(2, '0')}`;
}

function formatRange(startMin, endMin) {
  return `${minToHhmm(startMin)}～${minToHhmm(endMin)}`;
}

/**
 * 計算 [日出+1h, 日出+3h] 與所有 [高潮-3h, 高潮-2h] 之精準交集（重疊時段）
 */
function computeSunTideOverlap(sunriseHhmm, highTideHhmms) {
  const srMin = parseHhmmToMin(sunriseHhmm);
  if (srMin === null) {
    return {
      sunrise_window: '—',
      high_tide_windows: [],
      overlap_windows: [],
      overlap_text: '無'
    };
  }
  const srStart = srMin + 60;
  const srEnd = srMin + 180;
  const highTideWindows = [];
  const overlaps = [];

  for (const ht of highTideHhmms) {
    const htMin = parseHhmmToMin(ht);
    if (htMin === null) continue;
    const wStart = htMin - 180;
    const wEnd = htMin - 120;
    highTideWindows.push(formatRange(wStart, wEnd));

    // 同日區間交集
    const ovStart = Math.max(srStart, wStart);
    const ovEnd = Math.min(srEnd, wEnd);
    if (ovEnd > ovStart) {
      overlaps.push(formatRange(ovStart, ovEnd));
    }
  }

  return {
    sunrise_window: formatRange(srStart, srEnd),
    high_tide_windows: highTideWindows,
    overlap_windows: overlaps,
    overlap_text: overlaps.length > 0 ? overlaps.join('、') : '無'
  };
}

async function fetchWithTimeout(url, timeoutMs = 18000, maxRetries = 3) {
  let lastErr = null;
  for (let attempt = 1; attempt <= maxRetries; attempt += 1) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        signal: ctrl.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; TaiwanOSINTDailyCards/1.0)',
          Accept: 'application/json, application/rss+xml, application/xml, text/xml, text/html'
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res;
    } catch (err) {
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, attempt * 1500));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const JUNK_PORTAL_SOURCE_RE =
  /(蕃新聞|yam|pchome|msn|line\s*today|yahoo|奇摩|ctwant|nownews|ettoday|三立|民視|壹蘋|中天|東森|鏡週刊|香港01|星島|大紀元|新唐人)/i;

const AUTHORITATIVE_SOURCE_RE =
  /(中央社|中央通訊社|\bCNA\b|路透|Reuters|美聯社|\bAP\b|法新社|\bAFP\b|NHK|韓聯社|Yonhap|聯合報|聯合新聞網|經濟日報|自由時報|公視|軍聞社|青年日報|USNI|Defense News|Breaking Defense|Naval News|BBC|德國之聲|美國之音)/i;

function normalizeFeedSource(raw) {
  const s = String(raw || '').trim();
  if (!s || JUNK_PORTAL_SOURCE_RE.test(s)) return '';
  if (/中央社|中央通訊社|\bCNA\b/i.test(s)) return '中央社';
  if (/路透|Reuters/i.test(s)) return '路透社';
  if (/韓聯社|Yonhap/i.test(s)) return '韓聯社';
  if (/美聯社|\bAP\b/i.test(s)) return '美聯社';
  if (/法新社|\bAFP\b/i.test(s)) return '法新社';
  if (/聯合新聞網|聯合報/i.test(s)) return '聯合報';
  if (/自由時報/i.test(s)) return '自由時報';
  if (/軍聞社/i.test(s)) return '軍聞社';
  if (/青年日報/i.test(s)) return '青年日報';
  if (/公視/i.test(s)) return '公視';
  return s;
}

function cleanRssSnippet(rawDesc, title) {
  const clean = decodeXmlEntities(rawDesc)
    .replace(/^[（(]\s*(?:中央社|路透|美聯社|法新社)[^）)]{0,28}(?:報導|電|專電)\s*[）)]\s*/u, '')
    .replace(/\s*[-｜|]\s*[^-｜|]{2,18}\s*$/u, '')
    .replace(/\s+([。，、；：！？])/gu, '$1')
    .trim();
  if (!clean || clean.length < 24) return '';
  const stem = title.replace(/\s+/g, '').slice(0, 14);
  if (stem && clean.replace(/\s+/g, '').startsWith(stem) && clean.length <= title.length + 18) {
    return '';
  }
  return clean.slice(0, 120);
}

function parseRssItems(xml, defaultSource, limit = 15) {
  const items = [];
  const matches = xml.matchAll(/<item\b[\s\S]*?<\/item>/gi);
  for (const m of matches) {
    const block = m[0];
    const titleRaw = block.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '';
    const linkRaw = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || '';
    const pubDateRaw = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || '';
    const descRaw = block.match(/<description>([\s\S]*?)<\/description>/i)?.[1] || '';
    const sourceRaw = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1] || '';

    let title = decodeXmlEntities(titleRaw);
    let rawSource = decodeXmlEntities(sourceRaw) || defaultSource;
    if (title.includes(' - ')) {
      const idx = title.lastIndexOf(' - ');
      if (idx > 6 && title.length - idx < 32) {
        if (!sourceRaw) rawSource = title.slice(idx + 3).trim();
        title = title.slice(0, idx).trim();
      }
    }
    // 剔除轉載入口／農場雜訊來源（如蕃新聞、Yahoo、MSN、LINE TODAY 等）
    if (JUNK_PORTAL_SOURCE_RE.test(rawSource)) continue;
    const source = normalizeFeedSource(rawSource) || defaultSource;
    const link = decodeXmlEntities(linkRaw);
    let dateIso = '';
    let dateShort = '';
    if (pubDateRaw) {
      const d = new Date(pubDateRaw);
      if (!Number.isNaN(d.getTime())) {
        const tp = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Taipei',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit'
        }).format(d);
        dateIso = tp;
        dateShort = `${Number(tp.slice(5, 7))}/${Number(tp.slice(8, 10))}`;
      }
    }
    const snippet = cleanRssSnippet(descRaw, title);
    if (title && title.length >= 6) {
      items.push({
        title,
        summary: snippet,
        has_real_summary: Boolean(snippet),
        source,
        date_iso: dateIso,
        date_short: dateShort,
        url: link
      });
    }
    if (items.length >= limit) break;
  }
  return items;
}

const MIL_RELEVANCE_RE =
  /共機|共艦|共軍|解放軍|東部戰區|聯合戰備警巡|戰備警巡|國防部|國軍|軍聞社|航艦|航母|遼寧艦|山東艦|福建艦|兩棲|登陸|軍演|演訓|飛彈|導彈|戰機|轟炸機|無人機|防空|潛艦|驅逐艦|護衛艦|海警|防衛省|自衛隊|印太|美軍|北約|俄烏|烏克蘭|俄軍|烏軍|以色列|紅海|胡塞|中東|空襲|軍援|軍售|安理會|核潛艇|煉油廠|油輪|海軍|空軍|陸軍|Navy|Defense|Missile|Carrier|Fleet|PLA|Military|Drone|Strike|Submarine|Air Force/i;

function rankAndDedupe(list, maxCount = 12) {
  const seen = new Set();
  const scored = [];
  for (const item of list) {
    if (JUNK_PORTAL_SOURCE_RE.test(item.source || '')) continue;
    const key = item.title.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 18).toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const isZh = /[\u4e00-\u9fff]/.test(item.title);
    const isMil = MIL_RELEVANCE_RE.test(`${item.title} ${item.summary}`);
    const isAuth = AUTHORITATIVE_SOURCE_RE.test(item.source || '');
    const score =
      (isZh ? 10 : 0) +
      (isMil ? 22 : 0) +
      (item.lang === 'zh-TW' ? 6 : 0) +
      (isAuth ? 14 : 0) +
      (item.has_real_summary ? 12 : 0);
    scored.push({ item, score });
  }
  scored.sort((a, b) => b.score - a.score || (b.item.date_iso || '').localeCompare(a.item.date_iso || ''));
  return scored.slice(0, maxCount).map((s) => s.item);
}

async function fetchHukouWeatherData(tp, osintSnapshot) {
  // 新竹縣湖口鄉 (24.901, 121.044) 與 桃園觀音 (25.0564, 121.0866)
  const hukouQs = new URLSearchParams({
    latitude: '24.901',
    longitude: '121.044',
    hourly: 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,wind_direction_10m,weather_code',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,precipitation_probability_max,sunrise,sunset',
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
    fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${hukouQs}`).then((r) => r.json()),
    fetchWithTimeout(`https://api.open-meteo.com/v1/forecast?${guanyinSunQs}`).then((r) => r.json()),
    fetchWithTimeout(`https://marine-api.open-meteo.com/v1/marine?${guanyinMarineQs}`).then((r) => r.json()).catch(() => null)
  ]);

  const hourly = hukouRes.hourly || {};
  const daily = hukouRes.daily || {};
  const times = hourly.time || [];

  // 篩選今日白天 (06:00~18:00) 為主之觀測值
  const todayIndices = [];
  const daytimeIndices = [];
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
  const rainProbs = useIdx.map((i) => Number(hourly.precipitation_probability?.[i] ?? 10));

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
  const sunriseIso = guanyinSunRes?.daily?.sunrise?.[0] || daily.sunrise?.[0] || `${tp.dateStr}T06:38`;
  const sunriseHhmm = sunriseIso.slice(11, 16).replace(':', '');

  // 桃園觀音今日高潮時間：優先取 osint_snapshot.json，不足再從即時 Open-Meteo Marine 偵測
  let highTides = [];
  const guanyinSite = osintSnapshot?.sites?.find((s) => s.id === 'guanyin_coast');
  if (guanyinSite?.tide_extremes?.length) {
    highTides = guanyinSite.tide_extremes
      .filter((e) => e.type === '滿潮' && e.time.startsWith(tp.dateStr))
      .map((e) => e.time.slice(11, 16).replace(':', ''));
  }
  if (highTides.length < 2 && guanyinMarineRes?.hourly?.sea_level_height_msl) {
    const mt = guanyinMarineRes.hourly.time || [];
    const ml = guanyinMarineRes.hourly.sea_level_height_msl || [];
    const found = [];
    for (let i = 1; i < ml.length - 1; i += 1) {
      if (mt[i]?.startsWith(tp.dateStr) && ml[i] > ml[i - 1] && ml[i] >= ml[i + 1]) {
        found.push(mt[i].slice(11, 16).replace(':', ''));
      }
    }
    if (found.length) highTides = found.slice(0, 2);
  }
  if (!highTides.length && guanyinSite?.tide_extremes?.length) {
    highTides = guanyinSite.tide_extremes
      .filter((e) => e.type === '滿潮')
      .slice(0, 2)
      .map((e) => e.time.slice(11, 16).replace(':', ''));
  }

  const sunTide = computeSunTideOverlap(sunriseHhmm, highTides);

  // 北部 6 日溫度與降雨趨勢
  const days6 = [];
  const dTimes = daily.time || [];
  for (let i = 0; i < Math.min(6, dTimes.length); i += 1) {
    const dt = dTimes[i];
    const wd = WEEKDAYS_ZH[new Date(`${dt}T12:00:00+08:00`).getDay()];
    const tMin = Math.round(Number(daily.temperature_2m_min?.[i] ?? 15));
    const tMax = Math.round(Number(daily.temperature_2m_max?.[i] ?? 22));
    const rProb = Math.round(Number(daily.precipitation_probability_max?.[i] ?? 10));
    const rSum = Math.round(Number(daily.precipitation_sum?.[i] ?? 0) * 10) / 10;
    const code = Number(daily.weather_code?.[i] ?? 2);
    days6.push({
      date: dt,
      label: `${Number(dt.slice(5, 7))}/${Number(dt.slice(8, 10))}`,
      weekday: wd,
      temp_min: tMin,
      temp_max: tMax,
      rain_prob: rProb,
      rain_mm: rSum,
      weather_label: WMO_ZH[code] || '多雲'
    });
  }

  // 自動生成 2~3 條綜合分析與判斷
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
      high_tides: highTides,
      high_tide_windows: sunTide.high_tide_windows,
      overlap_text: sunTide.overlap_text
    },
    trend_6d: days6,
    analysis_points: analysisPoints,
    headline_tip: headlineTip,
    source_note: '資料來源：Open-Meteo（新竹湖口／桃園觀音實測與預報）、中央氣象署公開基準'
  };
}

async function fetchLiveMilitaryFeeds() {
  const feeds = [
    {
      bucket: 'intl',
      lang: 'zh-TW',
      source: '中央社',
      url: 'https://feeds.feedburner.com/rsscna/intworld'
    },
    {
      bucket: 'intl',
      lang: 'zh-TW',
      source: 'Google新聞-國際軍事',
      url: 'https://news.google.com/rss/search?q=(%E4%BF%84%E7%83%8F+OR+%E7%83%8F%E5%85%8B%E8%98%AD+OR+%E4%B8%AD%E6%9D%B1+OR+%E5%8C%97%E7%B4%84+OR+%E7%B4%85%E6%B5%B7)+(%E8%BB%8D%E4%BA%8B+OR+%E7%A9%BA%E8%A5%B2+OR+%E9%A3%9B%E5%BD%88+OR+%E7%84%A1%E4%BA%BA%E6%A9%9F)+when:5d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant'
    },
    {
      bucket: 'intl',
      lang: 'en',
      source: 'Defense News',
      url: 'https://www.defensenews.com/arc/outboundfeeds/rss/?outputType=xml'
    },
    {
      bucket: 'intl',
      lang: 'en',
      source: 'Breaking Defense',
      url: 'https://breakingdefense.com/feed/'
    },
    {
      bucket: 'indopac',
      lang: 'zh-TW',
      source: '中央社',
      url: 'https://feeds.feedburner.com/rsscna/intworld'
    },
    {
      bucket: 'indopac',
      lang: 'zh-TW',
      source: 'Google新聞-印太動態',
      url: 'https://news.google.com/rss/search?q=(%E6%97%A5%E6%9C%AC%E9%98%B2%E8%A1%9B%E7%9C%81+OR+%E8%87%AA%E8%A1%9B%E9%9A%8A+OR+%E5%8D%B0%E5%A4%AA+OR+%E5%8D%97%E6%B5%B7+OR+%E7%BE%8E%E8%BB%8D)+(%E8%BB%8D%E6%BC%94+OR+%E9%A3%9B%E5%BD%88+OR+%E8%89%A6%E9%9A%8A+OR+%E6%88%B0%E6%A9%9F+OR+%E9%98%B2%E8%A1%9B)+when:5d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant'
    },
    {
      bucket: 'indopac',
      lang: 'en',
      source: 'USNI News',
      url: 'https://news.usni.org/feed'
    },
    {
      bucket: 'indopac',
      lang: 'en',
      source: 'Naval News',
      url: 'https://www.navalnews.com/feed/'
    },
    {
      bucket: 'strait',
      lang: 'zh-TW',
      source: '中央社',
      url: 'https://feeds.feedburner.com/rsscna/mainland'
    },
    {
      bucket: 'strait',
      lang: 'zh-TW',
      source: '中央社',
      url: 'https://feeds.feedburner.com/rsscna/politics'
    },
    {
      bucket: 'strait',
      lang: 'zh-TW',
      source: 'Google新聞-兩岸軍情',
      url: 'https://news.google.com/rss/search?q=(%E8%81%AF%E5%90%88%E6%88%B0%E5%82%99%E8%AD%A6%E5%B7%A1+OR+%E5%85%B1%E6%A9%9F+%E5%85%B1%E8%89%A6+OR+%E8%BB%8D%E8%81%9E%E7%A4%BE+%E5%85%B1%E8%BB%8D+OR+%E9%81%BC%E5%AF%A7%E8%89%A6+OR+%E5%B1%B1%E6%9D%B1%E8%89%A6)+when:7d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant'
    },
    {
      bucket: 'pla_cn',
      lang: 'zh-TW',
      source: '共軍公開新聞-正體彙整',
      url: 'https://news.google.com/rss/search?q=(%E8%A7%A3%E6%94%BE%E8%BB%8D+OR+%E6%9D%B1%E9%83%A8%E6%88%B0%E5%8D%80+OR+%E4%B8%AD%E5%85%B1%E5%9C%8B%E9%98%B2%E9%83%A8+OR+%E8%88%AA%E8%89%A6+%E6%BC%94%E8%A8%93+OR+%E5%85%B1%E8%BB%8D+%E8%BB%8D%E6%BC%94)+when:10d&hl=zh-TW&gl=TW&ceid=TW:zh-Hant'
    },
    {
      bucket: 'pla_cn',
      lang: 'zh-CN',
      source: '中國國防部／軍媒公開源',
      url: 'https://news.google.com/rss/search?q=(%E8%A7%A3%E6%94%BE%E5%86%9B+OR+%E4%B8%9C%E9%83%A8%E6%88%98%E5%8C%BA+OR+%E4%B8%AD%E5%9B%BD%E5%9B%BD%E9%98%B2%E9%83%A8+OR+%E8%BE%BD%E5%AE%81%E8%88%B0+OR+%E5%B1%B1%E4%B8%9C%E8%88%B0+OR+%E7%A6%8F%E5%BB%BA%E8%88%B0)+when:10d&hl=zh-CN&gl=CN&ceid=CN:zh-Hans'
    }
  ];

  const buckets = { intl: [], indopac: [], strait: [], pla_cn: [] };

  await Promise.all(
    feeds.map(async (f) => {
      try {
        const res = await fetchWithTimeout(f.url, 10000);
        const xml = await res.text();
        const items = parseRssItems(xml, f.source, 12).map((it) => ({ ...it, lang: f.lang }));
        buckets[f.bucket].push(...items);
      } catch (err) {
        console.warn(`[cards] Feed skipped (${f.source}): ${err.message}`);
      }
    })
  );

  return {
    intl: rankAndDedupe(buckets.intl, 12),
    indopac: rankAndDedupe(buckets.indopac, 12),
    strait: rankAndDedupe(buckets.strait, 12),
    pla_cn: rankAndDedupe(buckets.pla_cn, 12)
  };
}

/**
 * 選用：若設定 GEMINI_API_KEY，呼叫 Gemini Interactions API (gemini-helium)
 * 以嚴謹國軍情報幕僚口徑產出繁體中文新聞摘要與敵情研析（絕不誇大、事實與研析嚴格分列）。
 */
async function refineWithGeminiIfConfigured(pools, mndSummary, tp) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const model = (process.env.GEMINI_MODEL || 'gemini-helium').trim();
  const prompt = `你是中華民國國軍基層情報幕僚，請依據以下「今日真實抓取之公開新聞標題與國防部動態」，嚴格以「正體中文（臺灣軍語）」產出 JSON（絕不可出現簡體字、絕不可憑空捏造未提供的事實、必須嚴格區分「已確認事實」與「分析判斷」）。

今日日期：${tp.rocDateWithDay}（西元 ${tp.dateStr}）

【國防部近 3 日官方動態】
${JSON.stringify(mndSummary.recent3, null, 2)}

【國防部近 30 日高架次／警巡專案紀錄】
${JSON.stringify(mndSummary.notablePatrols, null, 2)}

【候選新聞－國際現勢】
${JSON.stringify(pools.intl.slice(0, 8), null, 2)}

【候選新聞－亞太動態】
${JSON.stringify(pools.indopac.slice(0, 8), null, 2)}

【候選新聞－兩岸軍情】
${JSON.stringify(pools.strait.slice(0, 8), null, 2)}

【候選新聞－中國解放軍公開新聞（簡體請轉為正體臺灣用語）】
${JSON.stringify(pools.pla_cn.slice(0, 8), null, 2)}

請回傳純 JSON（不得包含 markdown 圍欄），結構如下：
{
  "intl_items": [{ "title": "14字內正體標題", "body": "38~52字客觀事實摘要，含日期與來源屬性", "source": "來源名" }],
  "indopac_items": [{ "title": "14字內正體標題", "body": "38~52字客觀事實摘要", "source": "來源名" }],
  "strait_items": [{ "title": "14字內正體標題", "body": "38~52字客觀事實摘要", "source": "來源名" }],
  "intl_analysis": [
    { "region": "國際／俄烏", "text": "32字內克制研析" },
    { "region": "中東／海運", "text": "32字內克制研析" },
    { "region": "印太局勢", "text": "32字內克制研析" },
    { "region": "臺海局勢", "text": "35字內克制研析，避免過度推論" }
  ],
  "intl_judgment": "32字內綜合判斷一句話",
  "pla_topic_title": "14字內共情研析專題主標題",
  "pla_topic_subtitle": "16字內副標題（例如：近期解放軍公開動態與情報研析）",
  "pla_public_news": [{ "title": "14字內正體標題", "body": "42字內摘要並註明為中共官方／媒體說法或公開觀測", "source": "來源名" }],
  "pla_facts": ["3條已確認公開事實（每條38字內）"],
  "pla_analysis": ["3條情報研析（每條42字內，須註明此為分析且單憑公開動態不足以判定即將衝突）"]
}
每個 news 陣列請精選 3 則（strait_items 精選 2 則）。`;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
      method: 'POST',
      signal: ctrl.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        model,
        store: false,
        system_instruction: '你是嚴謹的臺灣國防公開情報（OSINT）幕僚分析師，嚴守正體中文、來源歸屬、事實與研判分離原則，僅輸出有效 JSON。',
        input: prompt,
        response_format: { type: 'text', mime_type: 'application/json' },
        generation_config: { temperature: 0.2, max_output_tokens: 2400 }
      })
    });
    clearTimeout(timer);

    if (!res.ok) {
      const errTxt = await res.text().catch(() => '');
      throw new Error(`HTTP ${res.status} ${errTxt.slice(0, 160)}`);
    }
    const data = await res.json();
    // 兼容 Interactions API steps/outputs 結構取出文字
    const textParts = [];
    const containers = data.outputs || data.steps || [];
    for (const c of containers) {
      if (typeof c?.text === 'string') textParts.push(c.text);
      if (Array.isArray(c?.parts)) {
        for (const p of c.parts) if (typeof p?.text === 'string') textParts.push(p.text);
      }
      if (Array.isArray(c?.content)) {
        for (const p of c.content) if (typeof p?.text === 'string') textParts.push(p.text);
      }
    }
    const rawText = (data.output_text || textParts.join('')).trim();
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    console.log(`[cards] Gemini (${model}) staff summary generated OK.`);
    return { model, data: parsed };
  } catch (err) {
    console.warn(`[cards] Gemini refinement skipped (${err.message}); falling back to deterministic RSS mode.`);
    return null;
  }
}

function trimTitle(str, max = 22) {
  const s = String(str || '').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function buildDeterministicCards(pools, mndSummary, tp) {
  const pick3 = (arr, fallback) => {
    const picked = arr.slice(0, 3).map((x) => {
      const cleanSrc = normalizeFeedSource(x.source);
      const srcPrefix = cleanSrc ? `據${cleanSrc}報導，` : '外電報導指出，';
      const bodyText = x.has_real_summary
        ? `${x.date_short ? `${x.date_short} ` : ''}${x.summary}${/[。！？]$/.test(x.summary) ? '' : '。'}`
        : `${x.date_short ? `${x.date_short} ` : ''}${srcPrefix}${x.title}，相關動態與區域影響持續追蹤。`;
      return {
        title: trimTitle(x.title, 22),
        body: bodyText,
        source: cleanSrc || x.source,
        url: x.url || ''
      };
    });
    return picked.length ? picked : fallback;
  };

  const intlItems = pick3(pools.intl, [
    { title: '國際安全局勢持續演變', body: '本日未取得新國際軍事 RSS 條目，請由右側編輯區補充重點。', source: '公開新聞', url: '' }
  ]);
  const indopacItems = pick3(pools.indopac, [
    { title: '印太盟國防務動態追蹤', body: '本日未取得新印太軍事 RSS 條目，請由右側編輯區補充重點。', source: '公開新聞', url: '' }
  ]);
  const straitItems = pick3(pools.strait, []).slice(0, 2);

  const latest = mndSummary.recent3[0] || { date: tp.dateStr, aircraft: 0, ships: 0, official_vessels: 0, adiz_text: '國防部尚未發布本日更新。' };

  const intlAnalysis = [
    { region: '國際局勢', text: '俄烏與中東衝突持續牽動防空與能源海運安全，區域停火與外溢風險仍待觀察。' },
    { region: '印太局勢', text: '美日及印太盟國持續強化嚇阻部署與無人化建軍，反映區域安全政策長期調整。' },
    {
      region: '臺海局勢',
      text: `國防部近 7 日累計偵獲共機 ${mndSummary.cur7.aircraft_sum} 架次、共艦 ${mndSummary.cur7.ships_sum} 艘次、公務船 ${mndSummary.cur7.official_vessels_sum} 艘次；須持續關注活動頻率，但單日數字尚不足以判定即將衝突。`
    }
  ];

  const plaPublicNews = pick3([...pools.pla_cn, ...pools.strait], [
    { title: '解放軍公開演訓動態彙整', body: '持續監測中國國防部與軍媒公開發布之戰備演訓與艦機動態。', source: '公開新聞', url: '' }
  ]);

  const plaFacts = [
    `國防部最新公告（${latest.interval || latest.date}）：偵獲共機 ${latest.aircraft} 架次、共艦 ${latest.ships} 艘次、公務船 ${latest.official_vessels} 艘次。`,
    `近 7 日累計共機 ${mndSummary.cur7.aircraft_sum} 架次（30 日異常警戒線為 >${mndSummary.airUpperFence} 架次），共艦日均 ${mndSummary.cur7.ships_avg} 艘次維持常態巡弋。`,
    `國軍運用任務機、艦及岸置飛彈系統嚴密監控與應處；共艦與公務船屬每日累計艘次，非去重艦數。`
  ];

  const plaAnalysis = [
    '多型軍機配合共艦與公務船分區活動，顯示海空協同與灰色地帶常態施壓節奏延續（此為分析）。',
    '對臺影響：持續周邊軍演與巡弋增加我情監偵與應處負荷，並提高近距離接觸誤判風險（此為分析）。',
    '僅憑公開新聞敘述、警巡名稱或單日架次波動，尚不足以判定即將發動攻擊或完成封鎖部署，仍須併同後勤與海氣象條件綜合研判。'
  ];

  return {
    intl_items: intlItems,
    indopac_items: indopacItems,
    strait_items: straitItems,
    intl_analysis: intlAnalysis,
    intl_judgment: '國際安全局勢持續緊繃，臺海應密切關注共軍活動頻率及區域安全政策變化。',
    pla_topic_title: '共軍近期動態與公開共情研析',
    pla_topic_subtitle: `國防部公告 × 解放軍公開新聞彙整（截至 ${tp.monthDayLabel}）`,
    pla_public_news: plaPublicNews,
    pla_facts: plaFacts,
    pla_analysis: plaAnalysis
  };
}

async function main() {
  const tp = getTaipeiNow();
  console.log(`[cards] Building daily briefing cards snapshot at ${tp.iso}`);

  const [osintSnapshotLocal, mndLedgerLocal] = await Promise.all([
    fs.readFile(OSINT_SNAPSHOT_PATH, 'utf8').then(JSON.parse).catch(() => null),
    fs.readFile(MND_LEDGER_PATH, 'utf8').then(JSON.parse).catch(() => null)
  ]);
  const osintSnapshot = osintSnapshotLocal || (await downloadProtectedSnapshot('osint_snapshot'));
  const mndLedger = mndLedgerLocal || (await downloadProtectedSnapshot('mnd_ledger')) || [];

  const orderedLedger = [...(osintSnapshot?.ledger?.entries || mndLedger)].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const recent3 = orderedLedger.slice(-3).reverse();
  const airUpperFence = osintSnapshot?.ledger?.baseline_30d?.aircraft?.upper_fence ?? 20;
  const notablePatrols = [...orderedLedger]
    .reverse()
    .filter((r) => r.aircraft >= 15 || (r.event_tag && r.event_tag.includes('聯合戰備警巡')) || r.is_aircraft_anomaly)
    .slice(0, 4)
    .map((r) => ({
      date: r.date.slice(5).replace('-', '/'),
      aircraft: r.aircraft,
      ships: r.ships,
      official_vessels: r.official_vessels,
      tag: r.event_tag || (r.aircraft > airUpperFence ? '逾警戒線' : '高架次'),
      adiz_short: (r.adiz_text || '').slice(0, 46)
    }));

  const mndSummary = {
    latest_date: osintSnapshot?.ledger?.latest_date || orderedLedger.at(-1)?.date || tp.dateStr,
    recent3,
    notablePatrols: notablePatrols.length
      ? notablePatrols
      : recent3.map((r) => ({
          date: r.date.slice(5).replace('-', '/'),
          aircraft: r.aircraft,
          ships: r.ships,
          official_vessels: r.official_vessels,
          tag: r.event_tag || '常態動態',
          adiz_short: (r.adiz_text || '').slice(0, 46)
        })),
    cur7: osintSnapshot?.ledger?.current_7d || {
      aircraft_sum: 0,
      ships_sum: 0,
      ships_avg: 0,
      official_vessels_sum: 0
    },
    airUpperFence
  };

  const [hukouWeather, newsPools] = await Promise.all([
    fetchHukouWeatherData(tp, osintSnapshot),
    fetchLiveMilitaryFeeds()
  ]);

  const geminiResult = await refineWithGeminiIfConfigured(newsPools, mndSummary, tp);
  const fallbackData = buildDeterministicCards(newsPools, mndSummary, tp);
  const active = geminiResult?.data || fallbackData;

  const output = {
    schema_version: '1.0.0',
    generated_at: tp.iso,
    display_time: tp.displayTime,
    roc_date: tp.rocDate,
    roc_date_with_day: tp.rocDateWithDay,
    month_day_label: tp.monthDayLabel,
    ai_mode: geminiResult ? `gemini (${geminiResult.model})` : 'rss_deterministic',
    default_footer: '迅雷部隊關心您',
    hukou_weather: hukouWeather,
    intl_news: {
      roc_date_with_day: tp.rocDateWithDay,
      date_range_label: `新聞彙整截至 ${tp.monthDayLabel}`,
      intl_items: active.intl_items || fallbackData.intl_items,
      indopac_items: active.indopac_items || fallbackData.indopac_items,
      strait_items: active.strait_items || fallbackData.strait_items,
      mnd_recent_3d: recent3.map((r) => ({
        date: r.date.slice(5).replace('-', '/'),
        interval: r.interval,
        aircraft: r.aircraft,
        ships: r.ships,
        official_vessels: r.official_vessels,
        tag: r.event_tag || ''
      })),
      analysis: active.intl_analysis || fallbackData.intl_analysis,
      judgment: active.intl_judgment || fallbackData.intl_judgment,
      sources_note: '資料來源：國防部官網、USNI News、Defense News、Breaking Defense、Naval News、公開新聞彙整'
    },
    pla_analysis: {
      roc_date: tp.rocDate,
      topic_title: active.pla_topic_title || fallbackData.pla_topic_title,
      topic_subtitle: active.pla_topic_subtitle || fallbackData.pla_topic_subtitle,
      latest_mnd: recent3[0] || null,
      cur7: mndSummary.cur7,
      air_upper_fence: airUpperFence,
      notable_table: mndSummary.notablePatrols,
      public_news: active.pla_public_news || fallbackData.pla_public_news,
      facts: active.pla_facts || fallbackData.pla_facts,
      analysis: active.pla_analysis || fallbackData.pla_analysis,
      sources_list: [
        `中華民國國防部官網「即時軍事動態」（截至 ${mndSummary.latest_date} 06:00）`,
        '中國國防部／軍媒及印太防務公開新聞彙整（自動每日檢索）',
        '本卡整理已查得公開資料，非即時航跡或機密情資'
      ]
    },
    candidate_pools: newsPools
  };

  // 1. 公開氣象圖卡快照（僅含新竹湖口氣象與桃園觀音日出潮汐，不含任何軍情與敵情研析）
  const publicWeatherOutput = {
    schema_version: '1.0.0',
    generated_at: tp.iso,
    display_time: tp.displayTime,
    roc_date: tp.rocDate,
    roc_date_with_day: tp.rocDateWithDay,
    month_day_label: tp.monthDayLabel,
    default_footer: '迅雷部隊關心您',
    hukou_weather: hukouWeather
  };

  // 2. 受保護軍情與敵情研析快照（僅上傳至 Supabase RLS intel_snapshots，不進公開靜態目錄）
  const protectedIntelOutput = {
    schema_version: '1.0.0',
    generated_at: tp.iso,
    display_time: tp.displayTime,
    roc_date: tp.rocDate,
    roc_date_with_day: tp.rocDateWithDay,
    month_day_label: tp.monthDayLabel,
    ai_mode: geminiResult ? `gemini (${geminiResult.model})` : 'rss_deterministic',
    default_footer: '迅雷部隊關心您',
    intl_news: output.intl_news,
    pla_analysis: output.pla_analysis,
    candidate_pools: output.candidate_pools
  };

  await fs.mkdir(path.dirname(PUBLIC_WEATHER_OUTPUT_PATH), { recursive: true });
  await fs.writeFile(PUBLIC_WEATHER_OUTPUT_PATH, JSON.stringify(publicWeatherOutput, null, 2), 'utf8');
  await fs.mkdir(LOCAL_CACHE_DIR, { recursive: true });
  await fs.writeFile(PROTECTED_INTEL_CACHE_PATH, JSON.stringify(protectedIntelOutput, null, 2), 'utf8');
  await uploadProtectedSnapshot('intel_cards', protectedIntelOutput);
  console.log(
    `[cards] Wrote public ${PUBLIC_WEATHER_OUTPUT_PATH} & uploaded protected intel_cards | Hukou ${hukouWeather.temp_min}~${hukouWeather.temp_max}°C (Heat=${hukouWeather.heat_danger.index} ${hukouWeather.heat_danger.label}) | Overlap=${hukouWeather.guanyin_sun_tide.overlap_text} | Feeds: intl=${newsPools.intl.length}, indopac=${newsPools.indopac.length}, strait=${newsPools.strait.length}, pla=${newsPools.pla_cn.length} | AI=${output.ai_mode}`
  );
}

main().catch((err) => {
  console.error('[cards] Fatal error:', err);
  process.exit(1);
});
