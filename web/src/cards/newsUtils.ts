import type { CandidateNewsItem, NewsItem } from './types';

/**
 * 過濾低品質入口轉載／農場來源（不可出現在圖卡內文或頁尾來源列）
 */
const JUNK_SOURCE_RE =
  /(蕃新聞|yam|pchome|msn|line\s*today|yahoo|奇摩|google新聞|公開媒體|公開報導|公開新聞|ctwant|nownews|ettoday|三立|民視|壹蘋|中天|東森|鏡週刊|香港01|星島)/i;

/**
 * 將媒體名稱標準化為精簡權威簡稱；若為無意義轉載入口則回傳空字串
 */
export function normalizeSourceName(raw?: string | null): string {
  const s = String(raw || '').trim();
  if (!s || JUNK_SOURCE_RE.test(s)) return '';
  if (/中央社|中央通訊社|\bCNA\b/i.test(s)) return '中央社';
  if (/路透|Reuters/i.test(s)) return '路透社';
  if (/韓聯社|Yonhap/i.test(s)) return '韓聯社';
  if (/美聯社|\bAP\b/i.test(s)) return '美聯社';
  if (/法新社|\bAFP\b/i.test(s)) return '法新社';
  if (/NHK/i.test(s)) return 'NHK';
  if (/聯合報|聯合新聞網|\bUDN\b/i.test(s)) return '聯合報';
  if (/經濟日報/i.test(s)) return '經濟日報';
  if (/自由時報/i.test(s)) return '自由時報';
  if (/公視|\bPTS\b/i.test(s)) return '公視';
  if (/軍聞社/i.test(s)) return '軍聞社';
  if (/青年日報/i.test(s)) return '青年日報';
  if (/國防部/i.test(s)) return '國防部官網';
  if (/USNI/i.test(s)) return 'USNI News';
  if (/Defense News/i.test(s)) return 'Defense News';
  if (/Breaking Defense/i.test(s)) return 'Breaking Defense';
  if (/Naval News/i.test(s)) return 'Naval News';
  if (/BBC/i.test(s)) return 'BBC';
  if (/德國之聲|\bDW\b/i.test(s)) return '德國之聲';
  if (/美國之音|\bVOA\b/i.test(s)) return '美國之音';
  return s.replace(/\s*[-｜|].*$/, '').slice(0, 14).trim();
}

/**
 * 清理新聞內文中的無意義括號來源、轉載入口標籤、多餘空白與記者發稿前綴
 */
export function sanitizeNewsBody(raw: string): string {
  return String(raw || '')
    // 移除通訊社電頭，例如「（中央社台北30日綜合外電報導）」「（中央社記者XXX台北30日電）」
    .replace(/^[（(]\s*(?:中央社|路透|美聯社|法新社)[^）)]{0,28}(?:報導|電|專電)\s*[）)]\s*/u, '')
    // 移除句尾括號媒體／來源標記，例如「（蕃新聞）」「（來源：Yahoo奇摩新聞）」「(Reuters)」
    .replace(/\s*[（(]\s*(?:來源[:：]\s*)?[^）)]{1,24}\s*[）)]\s*[。.]?\s*$/u, (match) => {
      // 保留有實質語意的括號（例如傷亡或時間註記），僅移除媒體來源／入口名
      if (JUNK_SOURCE_RE.test(match) || /來源[:：]|報導|新聞|日報|通訊社|時報|News|Reuters|CNA|AFP|AP|NHK|TVBS|UDN/i.test(match)) {
        return '';
      }
      return match;
    })
    // 清理內文中殘留的媒體尾標「 - 蕃新聞」「 | Yahoo」
    .replace(/\s*[-｜|]\s*(?:蕃新聞|Yahoo[^。]*|LINE TODAY|MSN|中央社|自由時報|聯合新聞網|ETtoday|三立新聞[^\s]*)\s*/giu, '')
    // 移除中文標點前多餘空白（修正「（蕃新聞） 。」類排版瑕疵）
    .replace(/\s+([。，、；：！？）)])/gu, '$1')
    .replace(/([（(])\s+/gu, '$1')
    .replace(/\s{2,}/g, ' ')
    .replace(/[。.]{2,}$/u, '。')
    .trim();
}

/**
 * 依畫面上實際呈現之新聞與國防部動態，自動組合乾淨、無雜訊的頁尾資料來源列
 */
export function formatCleanSourcesNote(items: NewsItem[], includeMnd = true): string {
  const seen = new Set<string>();
  const list: string[] = [];
  if (includeMnd) {
    seen.add('國防部官網');
    list.push('國防部官網');
  }
  for (const it of items) {
    const clean = normalizeSourceName(it.source);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      list.push(clean);
    }
    if (list.length >= 4) break;
  }
  if (list.length === 0) return '國防部官網、中央社、公開外媒';
  return list.join('、');
}

/**
 * 將民國日期字串標準化為固定單行徽章格式，例如 "115.12.27 (日)"
 */
export function formatRocDateBadge(rocDateWithDay: string, fallbackWeekday?: string): string {
  const clean = String(rocDateWithDay || '').trim();
  const match = clean.match(/^(\d{2,3}\.\d{2}\.\d{2})\.?\s*(?:\(([^)]+)\))?/);
  if (match) {
    const day = match[2] || fallbackWeekday;
    return day ? `${match[1]} (${day})` : match[1];
  }
  return clean.replace(/\.$/, '');
}

/**
 * 萃取標題核心關鍵字（中文字雙字元 n-gram + 英文單字），用於比對兩則新聞是否重複
 */
function extractFingerprints(text: string): Set<string> {
  const cleaned = String(text || '')
    .toLowerCase()
    .replace(/[「」『』【】（）()《》：:、，,。！!？?\s….\-—|/]+/g, '');
  const tokens = new Set<string>();
  const latin = cleaned.match(/[a-z0-9]{3,}/g) || [];
  latin.forEach((w) => tokens.add(w));
  const cjk = cleaned.replace(/[a-z0-9]/g, '');
  for (let i = 0; i < cjk.length - 1; i += 1) {
    tokens.add(cjk.slice(i, i + 2));
  }
  return tokens;
}

function isSimilarTitle(a: string, b: string): boolean {
  const fa = extractFingerprints(a);
  const fb = extractFingerprints(b);
  if (fa.size === 0 || fb.size === 0) return false;
  let overlap = 0;
  fa.forEach((t) => {
    if (fb.has(t)) overlap += 1;
  });
  const ratio = overlap / Math.min(fa.size, fb.size);
  return ratio >= 0.28 || overlap >= 5;
}

/**
 * 嘗試從 RSS 預設內文中還原未截斷的完整標題（例如後端先前截斷至 20 字並加「…」時）
 */
function recoverFullHeadline(title: string, rawBody: string): {
  fullHeadline: string;
  datePrefix: string;
  isRawRssMirror: boolean;
  cleanBody: string;
} {
  const tTrim = String(title || '')
    .replace(/\s*[-｜|]\s*[^-｜|]{2,18}\s*$/u, '')
    .trim();
  const bSanitized = sanitizeNewsBody(rawBody);
  const dateMatch = bSanitized.match(/^(\d{1,2}\/\d{1,2})\s+/);
  const datePrefix = dateMatch ? `${dateMatch[1]} ` : '';
  const bodyCore = (dateMatch ? bSanitized.slice(dateMatch[0].length) : bSanitized)
    .replace(/。+\s*$/u, '')
    .trim();

  const tStem = tTrim.replace(/[….]+$/u, '').trim();
  const isRawRssMirror = Boolean(
    tStem.length >= 6 && (bodyCore === tStem || bodyCore.startsWith(tStem.slice(0, Math.min(12, tStem.length))))
  );

  if (isRawRssMirror && bodyCore.length >= tStem.length) {
    return { fullHeadline: bodyCore, datePrefix, isRawRssMirror: true, cleanBody: bodyCore };
  }
  return { fullHeadline: tStem, datePrefix, isRawRssMirror: false, cleanBody: bSanitized };
}

/**
 * 依自然語意分隔點（空白、！、？、｜、：、，）拆分主標與副標說明，絕不把中文字詞硬切兩半
 */
export function splitNaturalHeadline(fullHeadline: string, maxTitleChars = 22): {
  title: string;
  rest: string;
} {
  const cleaned = String(fullHeadline || '')
    .replace(/\s*[-｜|]\s*[^-｜|]{2,16}$/u, '')
    .replace(/[….]+$/u, '')
    .trim();

  if (cleaned.length <= maxTitleChars) {
    return { title: cleaned, rest: '' };
  }

  const seps = ['！', '？', '｜', '|', ' ', '　', '，', '、'];
  let bestIdx = -1;
  const searchHi = Math.min(cleaned.length - 4, maxTitleChars + 4);
  for (const sep of seps) {
    const idx = cleaned.indexOf(sep, 9);
    if (idx !== -1 && idx <= searchHi) {
      bestIdx = idx;
      break;
    }
  }
  if (bestIdx === -1) {
    const slice = cleaned.slice(0, maxTitleChars + 2);
    bestIdx = Math.max(
      slice.lastIndexOf(' '),
      slice.lastIndexOf('　'),
      slice.lastIndexOf('！'),
      slice.lastIndexOf('？'),
      slice.lastIndexOf('，'),
      slice.lastIndexOf('：')
    );
  }

  if (bestIdx >= 9) {
    const keepPunct = cleaned[bestIdx] === '！' || cleaned[bestIdx] === '？';
    const title = cleaned.slice(0, keepPunct ? bestIdx + 1 : bestIdx).trim();
    const rest = cleaned
      .slice(bestIdx + 1)
      .replace(/^[：:，,、\s　｜|\-—]+/u, '')
      .trim();
    return { title, rest };
  }

  return { title: cleaned, rest: '' };
}

export function cleanNewsTitle(raw: string, maxChars = 22): string {
  return splitNaturalHeadline(raw, maxChars).title;
}

/**
 * 對單一區塊或跨區塊新聞列表進行去重、清理無意義轉載來源、自然斷句並確保內文精簡完整
 */
export function dedupeAndFillNews(
  primary: NewsItem[],
  candidates: CandidateNewsItem[],
  limit: number,
  alreadyUsedTitles: string[] = []
): NewsItem[] {
  const used = [...alreadyUsedTitles];
  const result: NewsItem[] = [];

  const tryAdd = (item: NewsItem, skipJunkSource = false) => {
    const cleanSource = normalizeSourceName(item.source);
    if (skipJunkSource && !cleanSource && item.source && JUNK_SOURCE_RE.test(item.source)) {
      return;
    }

    const rec = recoverFullHeadline(item.title, item.body);
    if (!rec.fullHeadline || rec.fullHeadline.length < 4) return;
    if (used.some((u) => isSimilarTitle(u, rec.fullHeadline))) return;

    const { title, rest } = rec.isRawRssMirror
      ? splitNaturalHeadline(rec.fullHeadline, 22)
      : { title: rec.fullHeadline, rest: '' };

    const srcLead = cleanSource ? `據${cleanSource}報導，` : '外電報導指出，';

    let body: string;
    if (!rec.isRawRssMirror && rec.cleanBody.length >= 12) {
      body = rec.cleanBody.endsWith('。') || rec.cleanBody.endsWith('！') || rec.cleanBody.endsWith('？')
        ? rec.cleanBody
        : `${rec.cleanBody}。`;
    } else if (rest.length >= 16) {
      body = `${rec.datePrefix}${srcLead}${rest}。`;
    } else if (rest.length >= 6) {
      body = `${rec.datePrefix}${srcLead}${rest}；後續影響與官方回應仍待觀察。`;
    } else {
      body = `${rec.datePrefix}${srcLead}${title}，相關防務與安全動態持續發展，後續影響仍待觀察。`;
    }

    body = sanitizeNewsBody(body);
    if (body && !/[。！？]$/.test(body)) body = `${body}。`;

    used.push(rec.fullHeadline);
    result.push({
      ...item,
      source: cleanSource || item.source,
      title,
      body
    });
  };

  // 先納入主列表（保留科長手動編輯，但自動淨化「（蕃新聞）」等雜訊）
  for (const item of primary) {
    if (result.length >= limit) break;
    tryAdd(item, false);
  }

  // 不足則從候選池補齊，優先排除轉載入口雜訊
  if (result.length < limit && candidates.length > 0) {
    for (const c of candidates) {
      if (result.length >= limit) break;
      const candBody = sanitizeNewsBody(c.summary || '');
      const hasRealSummary = candBody.length >= 22 && !candBody.startsWith(c.title.slice(0, 12));
      tryAdd(
        {
          title: c.title,
          body: hasRealSummary ? `${c.date_short ? `${c.date_short} ` : ''}${candBody}` : `${c.date_short ? `${c.date_short} ` : ''}${c.title}。`,
          source: c.source,
          url: c.url
        },
        true
      );
    }
    // 若仍不足才放寬條件補滿
    if (result.length < limit) {
      for (const c of candidates) {
        if (result.length >= limit) break;
        tryAdd(
          {
            title: c.title,
            body: `${c.date_short ? `${c.date_short} ` : ''}${c.title}。`,
            source: c.source,
            url: c.url
          },
          false
        );
      }
    }
  }

  return result;
}
