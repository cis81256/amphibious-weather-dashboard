import type {
  CardKind,
  DailyCardsSnapshot,
  HukouWeatherCardData,
  IntlNewsCardData,
  PlaAnalysisCardData
} from './types';
import { dedupeAndFillNews, formatCleanSourcesNote, formatRocDateBadge } from './newsUtils';
import { toWeatherCard, type ThunderCardEditorialOverrides } from './thunderCardAdapter';
import { INTL_NEWS_THEMES, type IntlNewsDensity } from './intlNewsThemes';
import { parseIntlCardDateLabels } from './IntlNewsCardTemplate';

export interface PromptArtStyle {
  id: string;
  label: string;
  visualBrief: string;
}

export const PROMPT_ART_STYLES: ReadonlyArray<PromptArtStyle> = [
  {
    id: 'tactical_navy',
    label: '深海戰情科技風',
    visualBrief:
      '深海軍藍底（#081F33～#0F2342）搭配極淡戰術格線、亮紅斜線層級標記、重點高亮黃（#FFD05C）強調關鍵結論與重疊時段，專業現代軍情儀表板質感。'
  },
  {
    id: 'clean_editorial',
    label: '清爽白底公報風',
    visualBrief:
      '純白至微米白底（#FBF8F1）搭配深墨藍主字、細實線報紙格線與低飽和磚紅／鈷藍功能標色，像高級新聞資訊圖表，手機閱讀清晰不刺眼。'
  },
  {
    id: 'army_field',
    label: '陸軍野戰迷彩紀律風',
    visualBrief:
      '深橄欖軍綠底（#1B271A）搭配沙色與琥珀金數據字體、硬朗幾何切角區塊與極簡裝甲／地形輪廓線插畫，剛毅俐落的野戰簡報風格。'
  },
  {
    id: 'coastal_dawn',
    label: '海岸晨光插畫風',
    visualBrief:
      '柔和暖白底搭配頁首手繪風清晨海岸、燈塔與風力發電機橫幅插畫，以暖橘、海藍與湖水綠呈現氣溫與降雨變化，視覺親切有層次。'
  },
  {
    id: 'midnight_hud',
    label: '夜間儀表 HUD 風',
    visualBrief:
      '午夜靛藍底（#0B1026）搭配發光青綠環形數據儀表（呈現降雨機率或關鍵指標）、銳利卡片邊框與高對比等寬數字，極具現代科技張力。'
  },
  {
    id: 'swiss_poster',
    label: '瑞士現代資訊海報風',
    visualBrief:
      '高留白雙欄非對稱網格、粗黑體超大核心數字（如氣溫或共機架次）、精煉色塊對比（白／深藍／警示紅／重點黃），去花俏裝飾的雜誌級資訊海報。'
  }
];

export const INTL_PROMPT_ART_STYLES: ReadonlyArray<PromptArtStyle> = INTL_NEWS_THEMES.map((t) => ({
  id: t.id,
  label: t.label,
  visualBrief: t.promptBrief
}));

export function getPromptStylesForCard(cardKind: CardKind): ReadonlyArray<PromptArtStyle> {
  return cardKind === 'intl_news' ? INTL_PROMPT_ART_STYLES : PROMPT_ART_STYLES;
}

function computeOverlapTextForPrompt(sunrise: string | null | undefined, highTides: string[] | undefined): {
  solarRange: string;
  tideRanges: string[];
  overlapText: string;
} {
  const toMin = (hhmm: string) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  const fmt = (min: number) => {
    const w = ((min % 1440) + 1440) % 1440;
    return `${String(Math.floor(w / 60)).padStart(2, '0')}:${String(w % 60).padStart(2, '0')}`;
  };
  const fmtRange = (s: number, e: number) => `${fmt(s)}–${fmt(e)}`;

  if (!sunrise) {
    return { solarRange: '資料不足', tideRanges: [], overlapText: '資料不足' };
  }
  const sr = toMin(sunrise);
  const s1 = sr + 60;
  const s2 = sr + 180;
  const tides = highTides || [];
  if (tides.length === 0) {
    return { solarRange: fmtRange(s1, s2), tideRanges: [], overlapText: '資料不足' };
  }

  const tideRanges: string[] = [];
  const overlaps: string[] = [];
  for (const t of tides) {
    const tm = toMin(t);
    const t1 = tm - 180;
    const t2 = tm - 120;
    tideRanges.push(t1 < 0 ? `前日 ${fmt(t1)}–今日 ${fmt(t2)}` : fmtRange(t1, t2));
    const ov1 = Math.max(s1, t1);
    const ov2 = Math.min(s2, t2);
    if (ov2 > ov1) overlaps.push(fmtRange(ov1, ov2));
  }
  return {
    solarRange: fmtRange(s1, s2),
    tideRanges,
    overlapText: overlaps.length ? overlaps.join('、') : '無重疊'
  };
}

function commonRules(footerText: string, showFooter: boolean, style: PromptArtStyle): string {
  const footerRule =
    showFooter && footerText.trim()
      ? `- 右下角固定落款：「${footerText.trim()}」`
      : '- 右下角不放置單位落款';

  return [
    `【視覺風格與構圖要求】`,
    `- 比例與尺寸：9:16 手機直式資訊圖卡（建議 1080×1920，適合 LINE 群組直接閱讀）。`,
    `- 本次選定風格【${style.label}】：${style.visualBrief}`,
    `- 文字規範：100% 正體中文（臺灣軍語），字跡銳利清楚，嚴禁簡體字、嚴禁錯別字（特別注意「重疊時段」不可誤寫成「重量時段」）、嚴禁在底部生成亂碼或不存在的假資料來源。`,
    `- 數值精準度：所有日期、溫度、百分比、潮汐與共機艦數據必須完全照以下實測資料繪製，缺值標示「—」或「資料不足」，嚴禁自行編造數字或未提供的天氣警報。`,
    footerRule
  ].join('\n');
}

export interface BuildPromptParams {
  cardKind: CardKind;
  styleId: string;
  snapshot: DailyCardsSnapshot;
  weatherData: HukouWeatherCardData;
  weatherOverrides: ThunderCardEditorialOverrides;
  intlData: IntlNewsCardData;
  intlDensity?: IntlNewsDensity;
  showMndTable?: boolean;
  plaData: PlaAnalysisCardData;
  footerText: string;
  showFooter: boolean;
}

export function buildCardAiPrompt(params: BuildPromptParams): string {
  const styles = getPromptStylesForCard(params.cardKind);
  const style = styles.find((s) => s.id === params.styleId) || styles[0];
  const {
    cardKind,
    snapshot,
    weatherData,
    weatherOverrides,
    intlData,
    intlDensity = 'compact_large',
    showMndTable = false,
    plaData,
    footerText,
    showFooter
  } = params;

  if (cardKind === 'weather') {
    const wc = toWeatherCard(
      {
        generated_at: snapshot.generated_at,
        default_footer: snapshot.default_footer,
        hukou_weather: weatherData
      },
      {
        ...weatherOverrides,
        signature: showFooter ? footerText : ''
      }
    );
    const rocYear = Number(wc.date.slice(0, 4)) - 1911;
    const mm = wc.date.slice(5, 7);
    const dd = wc.date.slice(8, 10);
    const wd = ['日', '一', '二', '三', '四', '五', '六'][new Date(`${wc.date}T12:00:00+08:00`).getDay()];
    const rocHeader = `${rocYear}.${mm}.${dd}（星期${wd}）`;

    const sunTide = computeOverlapTextForPrompt(wc.coast?.sunrise, wc.coast?.highTides);
    const tempText = wc.low !== null && wc.high !== null ? `${wc.low}～${wc.high}°C` : '—';
    const feelsText = wc.feelsLow !== null && wc.feelsHigh !== null ? `${wc.feelsLow}～${wc.feelsHigh}°C` : '—';
    const windText =
      wc.windDirection || wc.windLevel !== null
        ? `${wc.windDirection}${wc.windLevel !== null ? ` ${wc.windLevel}級` : ''}`.trim()
        : '—';
    const windSpeedText = wc.windSpeed !== null ? `${wc.windSpeed} m/s` : '—';
    const rainText = wc.rain !== null ? `${wc.rain}%` : '—';
    const humText = wc.humidity !== null ? `${wc.humidity}%` : '—';
    const heatText =
      wc.heat && wc.heat.index !== null
        ? `${wc.heat.index}${wc.heat.label ? `（${wc.heat.label}）` : ''}`
        : '—';

    const forecastLines = (wc.forecast || [])
      .map((d) => {
        const dWd = ['日', '一', '二', '三', '四', '五', '六'][new Date(`${d.date}T12:00:00+08:00`).getDay()];
        const label = `${Number(d.date.slice(5, 7))}/${Number(d.date.slice(8, 10))}(${dWd})`;
        const tRange = d.low !== null && d.high !== null ? `${d.low}～${d.high}°C` : '—';
        const r = d.rain !== null ? `降雨 ${d.rain}%` : '降雨 —';
        return `  • ${label}：${d.condition || '—'}｜${tRange}｜${r}`;
      })
      .join('\n');

    const notesLines =
      wc.notes && wc.notes.length > 0
        ? wc.notes.map((n, i) => `  ${i + 1}. ${n}`).join('\n')
        : '  （請依上方真實數據簡要歸納明日溫差變化與最高降雨機率日期，勿編造未提供之天氣成因）';

    return [
      `請幫我製作一張「每日天氣資訊」高質感資訊圖卡（9:16 手機直式），完整且精準呈現以下最新氣象實測與預報資料：`,
      ``,
      commonRules(footerText, showFooter, style),
      ``,
      `【一、頁首資訊】`,
      `- 主標題：每日天氣資訊`,
      `- 民國日期：${rocHeader}`,
      `- 氣象地點：${wc.location}`,
      ``,
      `【二、今日天氣（${wc.location}）】`,
      `- 天氣型態：${wc.condition || '—'}`,
      `- 氣溫：${tempText}（主視覺最大字級強調）`,
      `- 體感溫度：${feelsText}`,
      `- 降雨機率：${rainText}｜相對濕度：${humText}`,
      `- 風向風力：${windText}｜風速：${windSpeedText}（數字與 m/s 不拆行）`,
      `- 中暑危險係數：${heatText}`,
      ``,
      `【三、日照與潮汐條件（${wc.coast?.location || '桃園觀音'}）】`,
      `- 日出時間：${wc.coast?.sunrise ?? '資料不足'}（日出後 1～3 小時：${sunTide.solarRange}）`,
      `- 高潮時間：${wc.coast?.highTides?.length ? wc.coast.highTides.join('、') : '資料不足'}${sunTide.tideRanges.length ? `（高潮前 2～3 小時：${sunTide.tideRanges.join('、')}）` : ''}`,
      `- 重疊時段（獨立色塊強調）：${sunTide.overlapText}`,
      ``,
      `【四、${wc.region || '北部'}多日趨勢（繪製高低溫雙折線＋每日降雨機率）】`,
      forecastLines || '  • 暫無多日趨勢資料',
      ``,
      `【五、綜合分析與判斷】`,
      notesLines,
      ``,
      `【六、底部一句提醒（高對比黃底重點條）】`,
      `- ${wc.takeaway || '請依上方氣溫與降雨資料撰寫一句 18 字內官兵提醒'}`,
      ``,
      `【七、頁尾標註】`,
      `- 左下資料來源：${wc.source || 'Open-Meteo、中央氣象署公開基準'}${wc.updatedAt ? `｜更新：${wc.updatedAt}` : ''}`
    ].join('\n');
  }

  if (cardKind === 'intl_news') {
    const isCompact = intlDensity === 'compact_large';
    const { topDateLabel, monthDayTitle } = parseIntlCardDateLabels(intlData.roc_date_with_day);
    const intlLimit = isCompact ? 2 : 3;
    const indoLimit = isCompact ? 2 : 3;
    const straitLimit = isCompact ? 1 : 2;
    const analysisLimit = isCompact ? 2 : 4;

    const intlItems = dedupeAndFillNews(intlData.intl_items, snapshot.candidate_pools.intl, intlLimit, []);
    const used1 = intlItems.map((i) => i.title);
    const indoItems = dedupeAndFillNews(intlData.indopac_items, snapshot.candidate_pools.indopac, indoLimit, used1);
    const used2 = [...used1, ...indoItems.map((i) => i.title)];
    const straitItems = dedupeAndFillNews(intlData.strait_items, snapshot.candidate_pools.strait, straitLimit, used2);
    const analysisItems = intlData.analysis.slice(0, analysisLimit);

    const fmtList = (list: typeof intlItems) =>
      list.map((it, i) => `  ${i + 1}. ● 【${it.title}】\n     ${it.body}`).join('\n');

    const mndLines = intlData.mnd_recent_3d
      .slice(0, 3)
      .map((r) => `  • ${r.date}：共機 ${r.aircraft} 架次｜共艦 ${r.ships} 艘次｜公務船 ${r.official_vessels} 艘次`)
      .join('\n');

    const analysisLines = analysisItems
      .map((a, i) => `  ${i + 1}. ● 【${a.region}】\n     ${a.text}`)
      .join('\n');

    const includeMnd = !isCompact || showMndTable;
    const densityGuide = isCompact
      ? '- 版面密度：大字精要版（2+2+1+2 則），務必採超大字級（主標題 ≥64px、分區標籤 ≥42px、新聞標題 ≥42px、內文 ≥33px），每則精簡 2～3 行並以清晰橫線分隔，確保手機 LINE 不需放大即可一眼讀完，嚴禁縮小字體硬塞內容！'
      : '- 版面密度：完整詳報版（3+3+2 則＋國防部近 3 日數據表＋綜合判斷），標題字級 ≥34px、內文 ≥27px，層級分明、留白足夠、高對比易讀。';

    const sections: string[] = [
      `請幫我製作一張「${monthDayTitle} 國際・軍事新聞」超大字體、高吸睛度每日情報圖卡（9:16 手機直式，1080×1920），嚴格依照以下真實情資與視覺版型繪製：`,
      ``,
      commonRules(footerText, showFooter, style),
      densityGuide,
      ``,
      `【頁首設計】`,
      `- 右上角斜切民國日期框：${topDateLabel}`,
      `- 大標題（單行特粗不換行，左側配亮色粗豎線或雙斜槓）：${monthDayTitle} 國際・軍事新聞`,
      ``,
      `【分區一｜國際現勢】`,
      fmtList(intlItems),
      ``,
      `【分區二｜亞太動態】`,
      fmtList(indoItems),
      ``,
      `【分區三｜兩岸軍情】`,
      fmtList(straitItems)
    ];

    if (includeMnd && mndLines) {
      sections.push(`- 附表（國防部每日 06:00 通報）：\n${mndLines}`);
    }

    sections.push(
      ``,
      `【分區四｜情報研析】`,
      analysisLines
    );

    if (!isCompact && intlData.judgment) {
      sections.push(``, `【綜合判斷（高對比醒目重點條）】`, `- ${intlData.judgment}`);
    }

    const cleanSources = formatCleanSourcesNote(
      [...intlItems, ...indoItems, ...straitItems],
      includeMnd || intlData.mnd_recent_3d.length > 0
    );
    sections.push(
      ``,
      `【頁尾落款】`,
      `- 左下角精簡來源：來源：${cleanSources}（${monthDayTitle}彙整）`,
      showFooter && footerText.trim()
        ? `- 右下角斜切部隊落款緞帶：「${footerText.trim()}」`
        : `- 右下角不放置單位落款`
    );

    return sections.join('\n');
  }

  // pla_analysis（共情敵情研析）
  const wdMatch = plaData.topic_subtitle.match(/\(([^)]+)\)/);
  const dateBadge = formatRocDateBadge(plaData.roc_date, wdMatch?.[1]);
  const publicNews = dedupeAndFillNews(
    plaData.public_news,
    [...snapshot.candidate_pools.pla_cn, ...snapshot.candidate_pools.strait],
    3,
    []
  );
  const latest = plaData.latest_mnd;
  const tableLines = plaData.notable_table
    .slice(0, 4)
    .map((r) => `  • ${r.date}：共機 ${r.aircraft} 架次｜共艦 ${r.ships}／公務船 ${r.official_vessels}｜[${r.tag}] ${r.adiz_short}`)
    .join('\n');

  return [
    `請幫我製作一張「敵情研究・公開共情研析」專題簡報圖卡（9:16 手機直式），務必嚴格區分「已確認公開事實」與「情報研析」：`,
    ``,
    commonRules(footerText, showFooter, style),
    ``,
    `【頁首】`,
    `- 標示：敵情研究・公開共情研析｜日期：${dateBadge}`,
    `- 主標題：${plaData.topic_title}`,
    `- 副標題：${plaData.topic_subtitle}`,
    ``,
    `【一、國防部公布最新動態（已確認公開事實＋大字數據卡）】`,
    `- 核心數據卡：最新 06:00 共機 ${latest?.aircraft ?? 0} 架次（近 7 日累計 ${plaData.cur7.aircraft_sum} 架次）｜共艦 ${latest?.ships ?? 0} 艘次｜公務船 ${latest?.official_vessels ?? 0} 艘次`,
    ...plaData.facts.map((f, i) => `  ${i + 1}. ${f}`),
    ``,
    `【二、近 30 日重點通報比較表（警戒線 > ${plaData.air_upper_fence} 架次）】`,
    tableLines,
    ``,
    `【三、解放軍近期公開新聞動態】`,
    ...publicNews.map((n, i) => `  ${i + 1}. 【${n.title}】${n.body}`),
    ``,
    `【四、情報研析｜與已確認事實分列】`,
    ...plaData.analysis.map((a, i) => `  ${i + 1}. ${a}`),
    ``,
    `【頁尾公開來源】`,
    ...plaData.sources_list.map((s) => `  • ${s}`)
  ].join('\n');
}
