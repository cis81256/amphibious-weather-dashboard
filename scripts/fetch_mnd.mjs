/**
 * 中華民國國防部全球資訊網「即時軍事動態」官方公開資料即時抓取器
 * 資料來源：https://www.mnd.gov.tw/news/plaactlist/{page}
 * 僅解析國防部正式發布之每日 06:00 動態與同日重大事件（如聯合戰備警巡、空飄氣球），零示範資料。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const LEDGER_PATH = path.join(ROOT_DIR, 'data', 'osint', 'mnd_ledger.json');

export function decodeHtmlEntities(str = '') {
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"');
}

async function fetchHtml(url) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) TaiwanOSINT/2.3',
      Accept: 'text/html,application/xhtml+xml'
    },
    signal: AbortSignal.timeout(15000)
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return decodeHtmlEntities(await res.text());
}

function rocToIsoDate(rocStr) {
  const m = rocStr.match(/(\d{3})[./年](\d{1,2})[./月](\d{1,2})/);
  if (!m) return null;
  const year = Number(m[1]) + 1911;
  const month = String(Number(m[2])).padStart(2, '0');
  const day = String(Number(m[3])).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function stripTagsToText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n+/g, '\n')
    .trim();
}

function parseDailyReport(url, titleDateIso, titleText, rawBodyText) {
  // 擷取活動動態段落（迄0600時止...）
  const activityMatch = rawBodyText.match(/迄0600時止[，,]([\s\S]*?)(?=三、|關鍵字|Share|$)/);
  const activitySentence = (activityMatch ? activityMatch[0] : rawBodyText)
    .replace(/\n/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  // 解析統計區間日期（如 115年12月26日...0600時至115年12月27日...0600時）
  const dateRangeMatch = rawBodyText.match(
    /(\d{3})年(\d{1,2})月(\d{1,2})日[^0-9]*0600時至(?:\d{3}年)?(\d{1,2})月(\d{1,2})日[^0-9]*0600時/
  );
  let interval = `${titleDateIso.slice(5).replace('-', '/')} 06:00 公布`;
  if (dateRangeMatch) {
    const m1 = String(Number(dateRangeMatch[2])).padStart(2, '0');
    const d1 = String(Number(dateRangeMatch[3])).padStart(2, '0');
    const m2 = String(Number(dateRangeMatch[4])).padStart(2, '0');
    const d2 = String(Number(dateRangeMatch[5])).padStart(2, '0');
    interval = `${m1}/${d1} 06:00–${m2}/${d2} 06:00`;
  }

  // 解析共機、共艦、公務船數量
  const noAircraft = rawBodyText.includes('未偵獲共機');
  const airMatch = activitySentence.match(/共機\s*(\d+)\s*架次/);
  const shipMatch = activitySentence.match(/共艦\s*(\d+)\s*艘/);
  const ovMatch = activitySentence.match(/公務船\s*(\d+)\s*艘/);

  const aircraft = airMatch ? Number(airMatch[1]) : noAircraft ? 0 : 0;
  const ships = shipMatch ? Number(shipMatch[1]) : 0;
  const officialVessels = ovMatch ? Number(ovMatch[1]) : 0;

  // 擷取空域原文敘述（優先取括號內逾越中線／進入空域原文）
  const parenMatch = activitySentence.match(/共機\s*\d+\s*架次[（(]([^）)]+)[）)]/);
  let adizText = '';
  if (parenMatch) {
    adizText = parenMatch[1].trim();
  } else if (noAircraft) {
    adizText = '未偵獲共機（國防部明確公布為 0 架次，無航跡圖）';
  } else if (aircraft > 0) {
    adizText = `偵獲共機 ${aircraft} 架次於臺海周邊活動`;
  } else {
    adizText = activitySentence.replace(/國軍運用任務機[\s\S]*$/, '').trim() || '未偵獲共機，僅海面船艦活動';
  }

  // 檢查是否提及空飄氣球或聯合戰備警巡
  const tags = [];
  if (rawBodyText.includes('聯合戰備警巡') || titleText.includes('聯合戰備警巡')) {
    tags.push('聯合戰備警巡');
  }
  if (rawBodyText.includes('空飄氣球')) {
    const balloonMatch = rawBodyText.match(/空飄氣球\s*(\d+)\s*顆/);
    tags.push(balloonMatch ? `空飄氣球 ${balloonMatch[1]} 顆` : '空飄氣球');
  }
  if (noAircraft) {
    tags.push('未偵獲共機');
  }

  return {
    date: titleDateIso,
    interval,
    aircraft,
    ships,
    official_vessels: officialVessels,
    adiz_text: adizText,
    raw_summary: activitySentence.slice(0, 220),
    event_tag: tags.length > 0 ? tags.join('・') : null,
    verification_status: 'official_verified',
    source_label: '國防部即時軍事動態',
    source_url: url
  };
}

export async function fetchOfficialMndLedger(targetDays = 30) {
  const maxPages = 6;
  const listItems = [];
  const seenUrls = new Set();

  for (let page = 1; page <= maxPages; page += 1) {
    const html = await fetchHtml(`https://www.mnd.gov.tw/news/plaactlist/${page}`);
    const mainMatch = html.match(/<main[\s\S]*?<\/main>/i);
    const body = mainMatch ? mainMatch[0] : html;
    const links = [...body.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)];

    for (const m of links) {
      const href = m[1];
      if (!href.includes('news/plaact/')) continue;
      const fullUrl = `https://www.mnd.gov.tw/${href.replace(/^\//, '')}`;
      if (seenUrls.has(fullUrl)) continue;
      seenUrls.add(fullUrl);

      const text = m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const dateIso = rocToIsoDate(text);
      if (!dateIso) continue;
      listItems.push({ url: fullUrl, dateIso, text });
    }
    if (listItems.length >= targetDays + 15) break;
  }

  // 分離每日 06:00 固定動態與同日補充通報（如聯合戰備警巡）
  const dailyCandidates = listItems.filter(
    (item) => item.text.includes('臺海周邊海、空域動態') || item.text.includes('臺海周邊空域動態')
  );
  const specialNotesByDate = new Map();
  for (const item of listItems) {
    if (item.text.includes('聯合戰備警巡')) {
      const prev = specialNotesByDate.get(item.dateIso) || [];
      prev.push('聯合戰備警巡');
      specialNotesByDate.set(item.dateIso, prev);
    }
  }

  // 每個日期取一筆最新的 06:00 公告，最多抓取 targetDays 天
  const uniqueByDate = [];
  const seenDates = new Set();
  for (const item of dailyCandidates) {
    if (seenDates.has(item.dateIso)) continue;
    seenDates.add(item.dateIso);
    uniqueByDate.push(item);
    if (uniqueByDate.length >= targetDays) break;
  }

  // 分批並行抓取詳細頁面（每批 6 筆，兼顧速度與禮貌）
  const records = [];
  const batchSize = 6;
  for (let i = 0; i < uniqueByDate.length; i += batchSize) {
    const batch = uniqueByDate.slice(i, i + batchSize);
    const settled = await Promise.allSettled(
      batch.map(async (item) => {
        const dHtml = await fetchHtml(item.url);
        const dMain = (dHtml.match(/<main[\s\S]*?<\/main>/i) || [dHtml])[0];
        const text = stripTagsToText(dMain);
        const rec = parseDailyReport(item.url, item.dateIso, item.text, text);

        // 若同日或前一日有國防部另發「聯合戰備警巡」專報，併入事件標記
        const specialTags = specialNotesByDate.get(item.dateIso);
        if (specialTags && (!rec.event_tag || !rec.event_tag.includes('聯合戰備警巡'))) {
          rec.event_tag = rec.event_tag ? `聯合戰備警巡・${rec.event_tag}` : '聯合戰備警巡';
        }
        return rec;
      })
    );
    for (const r of settled) {
      if (r.status === 'fulfilled') records.push(r.value);
    }
  }

  records.sort((a, b) => a.date.localeCompare(b.date));
  return records;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fetchOfficialMndLedger(30)
    .then(async (records) => {
      await fs.writeFile(LEDGER_PATH, JSON.stringify(records, null, 2), 'utf8');
      console.log(`[mnd] Successfully fetched ${records.length} official MND reports (${records[0]?.date} ~ ${records.at(-1)?.date})`);
      for (const r of records.slice(-7)) {
        console.log(`  ${r.date} | 共機 ${r.aircraft} | 共艦 ${r.ships} | 公務船 ${r.official_vessels} | ${r.event_tag || '-'} | ${r.adiz_text}`);
      }
    })
    .catch((err) => {
      console.error('[mnd] Fetch failed:', err);
      process.exit(1);
    });
}
