import type { CandidateNewsItem, NewsItem } from './types';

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
  const tTrim = String(title || '').trim();
  const bTrim = String(rawBody || '').trim();
  const dateMatch = bTrim.match(/^(\d{1,2}\/\d{1,2})\s+/);
  const datePrefix = dateMatch ? `${dateMatch[1]} ` : '';
  const bodyCore = (dateMatch ? bTrim.slice(dateMatch[0].length) : bTrim)
    .replace(/（來源：[^）]+）\s*$/u, '')
    .replace(/\s*[-｜|]\s*[^-｜|]{2,18}\s*$/u, '')
    .replace(/。+\s*$/u, '')
    .trim();

  const tStem = tTrim.replace(/[….]+$/u, '').trim();
  const isRawRssMirror = Boolean(
    tStem.length >= 6 && (bodyCore === tStem || bodyCore.startsWith(tStem.slice(0, Math.min(12, tStem.length))))
  );

  if (isRawRssMirror && bodyCore.length >= tStem.length) {
    return { fullHeadline: bodyCore, datePrefix, isRawRssMirror: true, cleanBody: bodyCore };
  }
  return { fullHeadline: tStem, datePrefix, isRawRssMirror: false, cleanBody: bTrim };
}

/**
 * 依自然語意分隔點（空白、！、？、｜、：、，）拆分主標與副標說明，絕不把中文字詞硬切兩半
 */
export function splitNaturalHeadline(fullHeadline: string, maxTitleChars = 24): {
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

  // 優先在 10..maxTitleChars+4 之間找自然句段分隔符
  const seps = ['！', '？', '｜', '|', ' ', '，', '、'];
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
    // 退而求其次找 maxTitleChars 內最後一個自然標點
    const slice = cleaned.slice(0, maxTitleChars + 2);
    bestIdx = Math.max(
      slice.lastIndexOf(' '),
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
      .replace(/^[：:，,、\s｜|\-—]+/u, '')
      .trim();
    return { title, rest };
  }

  return { title: cleaned, rest: '' };
}

export function cleanNewsTitle(raw: string, maxChars = 24): string {
  return splitNaturalHeadline(raw, maxChars).title;
}

/**
 * 對單一區塊或跨區塊新聞列表進行去重、自然斷句拆分並避免內文重複貼上標題
 */
export function dedupeAndFillNews(
  primary: NewsItem[],
  candidates: CandidateNewsItem[],
  limit: number,
  alreadyUsedTitles: string[] = []
): NewsItem[] {
  const used = [...alreadyUsedTitles];
  const result: NewsItem[] = [];

  const tryAdd = (item: NewsItem) => {
    const rec = recoverFullHeadline(item.title, item.body);
    if (!rec.fullHeadline || rec.fullHeadline.length < 4) return;
    if (used.some((u) => isSimilarTitle(u, rec.fullHeadline))) return;

    const { title, rest } = rec.isRawRssMirror
      ? splitNaturalHeadline(rec.fullHeadline, 25)
      : { title: rec.fullHeadline, rest: '' };

    let body: string;
    if (!rec.isRawRssMirror) {
      body = rec.cleanBody;
    } else if (rest.length >= 6) {
      body = `${rec.datePrefix}${rest}（${item.source || '公開報導'}）。`;
    } else {
      body = `${rec.datePrefix}據${item.source || '公開媒體'}通報，相關防務與安全動態持續發展，後續影響仍待觀察。`;
    }

    used.push(rec.fullHeadline);
    result.push({
      ...item,
      title,
      body
    });
  };

  for (const item of primary) {
    if (result.length >= limit) break;
    tryAdd(item);
  }

  if (result.length < limit && candidates.length > 0) {
    for (const c of candidates) {
      if (result.length >= limit) break;
      tryAdd({
        title: c.title,
        body: `${c.date_short ? `${c.date_short} ` : ''}${c.title}。（來源：${c.source}）`,
        source: c.source,
        url: c.url
      });
    }
  }

  return result;
}
