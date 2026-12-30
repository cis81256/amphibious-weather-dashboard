import React, { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  Check,
  CheckCircle2,
  CloudSun,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSearch,
  Lock,
  Newspaper,
  RefreshCw,
  RotateCcw,
  Share2,
  Shuffle,
  Sparkles,
  X
} from 'lucide-react';
import type {
  CandidateNewsItem,
  CardKind,
  DailyCardsSnapshot,
  HukouWeatherCardData,
  IntlNewsCardData,
  NewsItem,
  PlaAnalysisCardData
} from './types';
import { IntlNewsCardTemplate } from './IntlNewsCardTemplate';
import { PlaAnalysisCardTemplate } from './PlaAnalysisCardTemplate';
import { ThunderCardPanel } from './ThunderCardPanel';
import { cleanNewsTitle, normalizeSourceName, sanitizeNewsBody } from './newsUtils';
import type { ThunderCardEditorialOverrides } from './thunderCardAdapter';
import { buildCardAiPrompt, getPromptStylesForCard, PROMPT_ART_STYLES } from './promptGenerator';
import {
  getIntlNewsTheme,
  INTL_NEWS_THEMES,
  type IntlNewsDensity,
  type IntlNewsThemeId
} from './intlNewsThemes';
import { fetchLiveHukouWeather, isWeatherSnapshotStale } from './liveWeatherClient';
import { useS1Auth } from '../auth/S1AuthContext';
import { S1AuthGate, S1UserBadge } from '../auth/S1AuthGate';
import { fetchProtectedSnapshot, safeExternalUrl } from '../auth/protectedData';

interface PublicWeatherCardFile {
  schema_version: string;
  generated_at: string;
  display_time: string;
  roc_date: string;
  roc_date_with_day: string;
  month_day_label: string;
  default_footer?: string;
  hukou_weather: HukouWeatherCardData;
}

interface ProtectedIntelCardsPayload {
  schema_version?: string;
  generated_at?: string;
  display_time?: string;
  roc_date?: string;
  roc_date_with_day?: string;
  month_day_label?: string;
  ai_mode?: string;
  default_footer?: string;
  intl_news: IntlNewsCardData;
  pla_analysis: PlaAnalysisCardData;
  candidate_pools: DailyCardsSnapshot['candidate_pools'];
}

function makeEmptyIntl(rocDateWithDay = ''): IntlNewsCardData {
  return {
    roc_date_with_day: rocDateWithDay,
    date_range_label: '',
    intl_items: [],
    indopac_items: [],
    strait_items: [],
    mnd_recent_3d: [],
    analysis: [],
    judgment: '',
    sources_note: ''
  };
}

function makeEmptyPla(rocDate = ''): PlaAnalysisCardData {
  return {
    roc_date: rocDate,
    topic_title: '',
    topic_subtitle: '',
    latest_mnd: null,
    cur7: { aircraft_sum: 0, ships_sum: 0, ships_avg: 0, official_vessels_sum: 0 },
    air_upper_fence: 20,
    notable_table: [],
    public_news: [],
    facts: [],
    analysis: [],
    sources_list: []
  };
}

const CARD_WIDTH = 1080;
const INTL_THEME_STORAGE_KEY = 'xunlei_intl_news_theme_v1';

function readSavedIntlTheme(): IntlNewsThemeId {
  try {
    const saved = window.localStorage.getItem(INTL_THEME_STORAGE_KEY);
    if (saved && INTL_NEWS_THEMES.some((t) => t.id === saved)) {
      return saved as IntlNewsThemeId;
    }
  } catch {
    // ignore storage errors
  }
  return 'thunder_cyan';
}

function readInitialCard(): CardKind {
  if (typeof window === 'undefined') return 'weather';
  const params = new URLSearchParams(window.location.search);
  const c = params.get('card');
  if (c === 'intl_news' || c === 'pla_analysis' || c === 'weather') return c;
  return 'weather';
}

export const DailyCardsStudio: React.FC = () => {
  const { isActiveUser } = useS1Auth();
  const [snapshot, setSnapshot] = useState<DailyCardsSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<CardKind>(readInitialCard);
  const [weatherResetSignal, setWeatherResetSignal] = useState(0);
  const [weatherOverrides, setWeatherOverrides] = useState<ThunderCardEditorialOverrides>({});
  const [weatherRefreshing, setWeatherRefreshing] = useState(false);
  const [weatherLiveSource, setWeatherLiveSource] = useState<'static' | 'live'>('static');
  const [intlTheme, setIntlTheme] = useState<IntlNewsThemeId>(readSavedIntlTheme);
  const [intlDensity, setIntlDensity] = useState<IntlNewsDensity>('compact_large');
  const [showMndOnCompact, setShowMndOnCompact] = useState(false);
  const [footerText, setFooterText] = useState('迅雷部隊關心您');
  const [showFooter, setShowFooter] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  // 一鍵生成 AI 繪圖提示詞彈窗狀態
  const [promptModalOpen, setPromptModalOpen] = useState(false);
  const [promptStyleId, setPromptStyleId] = useState<string>(PROMPT_ART_STYLES[0].id);
  const [promptDraft, setPromptDraft] = useState('');
  const [promptCopied, setPromptCopied] = useState(false);
  const promptTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [exportedResult, setExportedResult] = useState<{
    objectUrl: string;
    filename: string;
    width: number;
    height: number;
    blob: Blob;
  } | null>(null);

  const [weatherData, setWeatherData] = useState<HukouWeatherCardData | null>(null);
  const [intlData, setIntlData] = useState<IntlNewsCardData | null>(null);
  const [plaData, setPlaData] = useState<PlaAnalysisCardData | null>(null);
  const [intelLoaded, setIntelLoaded] = useState(false);
  const [intelError, setIntelError] = useState<string | null>(null);
  const [candidateBucket, setCandidateBucket] = useState<'intl' | 'indopac' | 'strait' | 'pla_cn'>('intl');

  // 等比預覽縮放（外層縮放，內層 exportNodeRef 維持 1080px 原始寬度供高清 PNG 匯出）
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const exportNodeRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(0.5);
  const [measuredHeight, setMeasuredHeight] = useState(1920);

  const applyLiveWeather = async (baseSnap: DailyCardsSnapshot | null, cancelledRef?: { current: boolean }) => {
    setWeatherRefreshing(true);
    try {
      const live = await fetchLiveHukouWeather();
      if (cancelledRef?.current) return;
      setWeatherData(structuredClone(live.hukou_weather));
      setWeatherLiveSource('live');
      const fallbackIntl: IntlNewsCardData = {
        roc_date_with_day: live.roc_date_with_day,
        date_range_label: '',
        intl_items: [],
        indopac_items: [],
        strait_items: [],
        mnd_recent_3d: [],
        analysis: [],
        judgment: '',
        sources_note: ''
      };
      const fallbackPla: PlaAnalysisCardData = {
        roc_date: live.roc_date,
        topic_title: '',
        topic_subtitle: '',
        latest_mnd: null,
        cur7: { aircraft_sum: 0, ships_sum: 0, ships_avg: 0, official_vessels_sum: 0 },
        air_upper_fence: 20,
        notable_table: [],
        public_news: [],
        facts: [],
        analysis: [],
        sources_list: []
      };
      setIntlData((prev) => prev ?? fallbackIntl);
      setPlaData((prev) => prev ?? fallbackPla);
      setSnapshot((prev) => {
        const target = prev ?? baseSnap;
        if (!target) {
          return {
            schema_version: '1.0.0',
            generated_at: live.generated_at,
            display_time: live.display_time,
            roc_date: live.roc_date,
            roc_date_with_day: live.roc_date_with_day,
            month_day_label: live.month_day_label,
            ai_mode: 'browser_live_weather',
            default_footer: '迅雷部隊關心您',
            hukou_weather: live.hukou_weather,
            intl_news: fallbackIntl,
            pla_analysis: fallbackPla,
            candidate_pools: { intl: [], indopac: [], strait: [], pla_cn: [] }
          };
        }
        return {
          ...target,
          generated_at: live.generated_at,
          display_time: live.display_time,
          roc_date: live.roc_date,
          roc_date_with_day: live.roc_date_with_day,
          month_day_label: live.month_day_label,
          hukou_weather: live.hukou_weather
        };
      });
    } catch (err) {
      console.warn('[DailyCards] 瀏覽器即時氣象更新失敗，改沿用既有快照:', err);
      if (!baseSnap) throw err;
    } finally {
      if (!cancelledRef?.current) setWeatherRefreshing(false);
    }
  };

  useEffect(() => {
    const cancelledRef = { current: false };
    // 僅抓取公開氣象快照（不含任何軍事新聞或敵情研析），確保未登入者完全無法取得非氣象情資
    const url = `${import.meta.env.BASE_URL}data/weather_card.json`;
    fetch(url, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<PublicWeatherCardFile>;
      })
      .then((pub) => {
        if (cancelledRef.current) return;
        const emptyIntl = makeEmptyIntl(pub.roc_date_with_day);
        const emptyPla = makeEmptyPla(pub.roc_date);
        const combined: DailyCardsSnapshot = {
          schema_version: pub.schema_version || '1.0.0',
          generated_at: pub.generated_at,
          display_time: pub.display_time,
          roc_date: pub.roc_date,
          roc_date_with_day: pub.roc_date_with_day,
          month_day_label: pub.month_day_label,
          ai_mode: 'weather_public_only',
          default_footer: pub.default_footer || '迅雷部隊關心您',
          hukou_weather: pub.hukou_weather,
          intl_news: emptyIntl,
          pla_analysis: emptyPla,
          candidate_pools: { intl: [], indopac: [], strait: [], pla_cn: [] }
        };
        setSnapshot(combined);
        setWeatherData(structuredClone(pub.hukou_weather));
        setIntlData((prev) => prev ?? emptyIntl);
        setPlaData((prev) => prev ?? emptyPla);
        if (pub.default_footer) setFooterText(pub.default_footer);

        // 若公開氣象快照不是台灣今日或已超過 30 分鐘，立即於瀏覽器端直連 Open-Meteo 更新（0 秒等待 GitHub 排程）
        if (isWeatherSnapshotStale(pub.generated_at, 30)) {
          void applyLiveWeather(combined, cancelledRef);
        }
      })
      .catch(async (err: unknown) => {
        if (cancelledRef.current) return;
        // 即使靜態快照讀不到，仍嘗試直連 Open-Meteo 確保氣象頁面永遠可用
        try {
          await applyLiveWeather(null, cancelledRef);
        } catch {
          if (!cancelledRef.current) setError(err instanceof Error ? err.message : String(err));
        }
      });
    return () => {
      cancelledRef.current = true;
    };
  }, []);

  // 僅於通過 Project S1 驗證（isActiveUser === true）後，才向 Supabase RLS 讀取軍事新聞與共情研析
  useEffect(() => {
    if (!isActiveUser) {
      setIntelLoaded(false);
      setIntelError(null);
      setIntlData((prev) => (prev ? makeEmptyIntl(prev.roc_date_with_day) : null));
      setPlaData((prev) => (prev ? makeEmptyPla(prev.roc_date) : null));
      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              ai_mode: 'weather_public_only',
              intl_news: makeEmptyIntl(prev.roc_date_with_day),
              pla_analysis: makeEmptyPla(prev.roc_date),
              candidate_pools: { intl: [], indopac: [], strait: [], pla_cn: [] }
            }
          : prev
      );
      return;
    }

    let cancelled = false;
    setIntelError(null);
    fetchProtectedSnapshot<ProtectedIntelCardsPayload>('intel_cards')
      .then((intel) => {
        if (cancelled) return;
        setIntlData(structuredClone(intel.intl_news));
        setPlaData(structuredClone(intel.pla_analysis));
        setSnapshot((prev) =>
          prev
            ? {
                ...prev,
                ai_mode: intel.ai_mode || 'rss_deterministic',
                intl_news: intel.intl_news,
                pla_analysis: intel.pla_analysis,
                candidate_pools: intel.candidate_pools || { intl: [], indopac: [], strait: [], pla_cn: [] }
              }
            : prev
        );
        setIntelLoaded(true);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setIntelError(err instanceof Error ? err.message : '無法讀取受保護軍事情報快照');
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isActiveUser]);

  useEffect(() => {
    const updateMetrics = () => {
      const wrap = previewWrapRef.current;
      const card = exportNodeRef.current;
      if (wrap) {
        const avail = Math.max(260, wrap.clientWidth - 4);
        setPreviewScale(Math.min(0.62, avail / CARD_WIDTH));
      }
      if (card) {
        setMeasuredHeight(card.scrollHeight || 1920);
      }
    };
    updateMetrics();
    const t1 = window.setTimeout(updateMetrics, 150);
    const t2 = window.setTimeout(updateMetrics, 600);
    window.addEventListener('resize', updateMetrics);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', updateMetrics);
    };
  }, [activeCard, weatherData, intlData, plaData, showFooter, footerText, intlTheme, intlDensity, showMndOnCompact, intelLoaded]);

  const handleSelectIntlTheme = (nextTheme: IntlNewsThemeId) => {
    setIntlTheme(nextTheme);
    try {
      window.localStorage.setItem(INTL_THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore storage errors
    }
  };

  const openPromptModal = (customStyleId?: string) => {
    if (!snapshot || !weatherData || !intlData || !plaData) return;
    const styles = getPromptStylesForCard(activeCard);
    const defaultForCard = activeCard === 'intl_news' ? intlTheme : promptStyleId;
    const candidateId = customStyleId || defaultForCard;
    const styleId = styles.some((s) => s.id === candidateId) ? candidateId : styles[0].id;
    setPromptStyleId(styleId);
    setPromptDraft(
      buildCardAiPrompt({
        cardKind: activeCard,
        styleId,
        snapshot,
        weatherData,
        weatherOverrides,
        intlData,
        intlDensity,
        showMndTable: showMndOnCompact,
        plaData,
        footerText,
        showFooter
      })
    );
    setPromptCopied(false);
    setPromptModalOpen(true);
  };

  const handleRandomPromptStyle = () => {
    const styles = getPromptStylesForCard(activeCard);
    const others = styles.filter((s) => s.id !== promptStyleId);
    const next = others[Math.floor(Math.random() * others.length)] || styles[0];
    openPromptModal(next.id);
  };

  const handleCopyPrompt = async () => {
    if (!promptDraft.trim()) return;
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(promptDraft);
        copied = true;
      }
    } catch {
      copied = false;
    }
    if (!copied && promptTextareaRef.current) {
      promptTextareaRef.current.focus();
      promptTextareaRef.current.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        copied = false;
      }
    }
    if (copied) {
      setPromptCopied(true);
      window.setTimeout(() => setPromptCopied(false), 2600);
    }
  };

  const handleReset = () => {
    if (!snapshot) return;
    setWeatherData(structuredClone(snapshot.hukou_weather));
    setIntlData(structuredClone(snapshot.intl_news));
    setPlaData(structuredClone(snapshot.pla_analysis));
    setFooterText(snapshot.default_footer || '迅雷部隊關心您');
    setShowFooter(true);
    setWeatherResetSignal((n) => n + 1);
  };

  // 清理前一次匯出建立的 ObjectURL，避免記憶體累積
  useEffect(() => {
    return () => {
      if (exportedResult?.objectUrl) {
        URL.revokeObjectURL(exportedResult.objectUrl);
      }
    };
  }, [exportedResult]);

  /**
   * 跨裝置（桌機＋iOS Chrome/Safari＋Android）防呆 PNG 匯出：
   * 1. 等待字體載入完成
   * 2. 以 1080px 原始尺寸匯出（自動降階重試，避免 iOS WebKit 跨網域字體或高像素上限中斷）
   * 3. 產出 Blob ObjectURL：桌機自動觸發下載；手機／全裝置同步開啟預覽彈窗（支援系統分享傳 LINE、長按存相簿、同步點擊下載）
   */
  const handleExportPng = async () => {
    if (!exportNodeRef.current || !snapshot) return;
    setExporting(true);
    setExportError(null);

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
      const node = exportNodeRef.current;
      const naturalHeight = Math.max(800, node.scrollHeight);
      const dateCode = snapshot.roc_date.replace(/\.$/, '').replace(/\./g, '');
      const intlThemeSpec = getIntlNewsTheme(intlTheme);
      const cardNameMap: Record<CardKind, string> = {
        weather: '每日氣象戰情圖卡_新竹湖口',
        intl_news: `國際軍事新聞圖卡_${intlThemeSpec.shortLabel}`,
        pla_analysis: '共情敵情研析圖卡'
      };
      const filename = `${dateCode}_${cardNameMap[activeCard]}.png`;
      const exportBg = activeCard === 'intl_news' ? intlThemeSpec.exportBg : '#0A1628';

      const isIOS =
        typeof navigator !== 'undefined' &&
        (/iPad|iPhone|iPod/.test(navigator.userAgent) ||
          (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

      // iOS WebKit 記憶體較嚴格且對跨網域字體內嵌易報錯，優先以穩定參數嘗試並設多層備援
      const attempts: Array<{ pixelRatio: number; skipFonts: boolean }> = isIOS
        ? [
            { pixelRatio: 1.5, skipFonts: true },
            { pixelRatio: 1, skipFonts: true }
          ]
        : [
            { pixelRatio: 2, skipFonts: false },
            { pixelRatio: 2, skipFonts: true },
            { pixelRatio: 1.5, skipFonts: true }
          ];

      let dataUrl = '';
      let usedRatio = 2;
      let lastErr: unknown = null;

      for (const opt of attempts) {
        try {
          const url = await toPng(node, {
            cacheBust: true,
            pixelRatio: opt.pixelRatio,
            skipFonts: opt.skipFonts,
            width: CARD_WIDTH,
            height: naturalHeight,
            backgroundColor: exportBg,
            style: {
              transform: 'none',
              margin: '0',
              width: `${CARD_WIDTH}px`,
              height: `${naturalHeight}px`
            }
          });
          if (url && url.startsWith('data:image/png') && url.length > 5000) {
            dataUrl = url;
            usedRatio = opt.pixelRatio;
            break;
          }
        } catch (err) {
          lastErr = err;
        }
      }

      if (!dataUrl) {
        throw lastErr instanceof Error ? lastErr : new Error('瀏覽器無法合成圖片，請稍後再試');
      }

      // 轉為 Blob 與 ObjectURL（遠比超大 base64 data URI 穩定）
      const blobRes = await fetch(dataUrl);
      const blob = await blobRes.blob();
      const objectUrl = URL.createObjectURL(blob);

      setExportedResult({
        objectUrl,
        filename,
        width: Math.round(CARD_WIDTH * usedRatio),
        height: Math.round(naturalHeight * usedRatio),
        blob
      });

      // 非 iOS 裝置同步嘗試自動下載（iOS 由彈窗提供同步手勢之「分享／存相簿／下載」按鈕）
      if (!isIOS) {
        const a = document.createElement('a');
        a.download = filename;
        a.href = objectUrl;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    } catch (err) {
      setExportError(err instanceof Error ? err.message : '圖片合成失敗');
    } finally {
      setExporting(false);
    }
  };

  const handleNativeShare = async () => {
    if (!exportedResult) return;
    try {
      const file = new File([exportedResult.blob], exportedResult.filename, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: exportedResult.filename
        });
      } else {
        window.open(exportedResult.objectUrl, '_blank', 'noopener');
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      window.open(exportedResult.objectUrl, '_blank', 'noopener');
    }
  };

  const applyCandidateToSlot = (cand: CandidateNewsItem, slotIdx: number) => {
    const cleanTitle = cleanNewsTitle(cand.title, 22);
    const cleanSrc = normalizeSourceName(cand.source);
    const cleanSum = sanitizeNewsBody(cand.summary || '');
    const hasRealSum = cleanSum.length >= 22 && !cleanSum.startsWith(cleanTitle.slice(0, 10));
    const srcLead = cleanSrc ? `據${cleanSrc}報導，` : '外電報導指出，';
    const rawBody = hasRealSum
      ? `${cand.date_short ? `${cand.date_short} ` : ''}${cleanSum}`
      : `${cand.date_short ? `${cand.date_short} ` : ''}${srcLead}${cand.title}。`;
    const body = sanitizeNewsBody(rawBody);
    const newsItem: NewsItem = {
      title: cleanTitle,
      body: /[。！？]$/.test(body) ? body : `${body}。`,
      source: cleanSrc || cand.source,
      url: cand.url
    };

    if (activeCard === 'pla_analysis' && plaData) {
      const next = [...plaData.public_news];
      next[slotIdx] = newsItem;
      setPlaData({ ...plaData, public_news: next });
      return;
    }

    if (activeCard === 'intl_news' && intlData) {
      if (candidateBucket === 'intl') {
        const next = [...intlData.intl_items];
        next[slotIdx] = newsItem;
        setIntlData({ ...intlData, intl_items: next });
      } else if (candidateBucket === 'indopac') {
        const next = [...intlData.indopac_items];
        next[slotIdx] = newsItem;
        setIntlData({ ...intlData, indopac_items: next });
      } else if (candidateBucket === 'strait') {
        const next = [...intlData.strait_items];
        next[Math.min(slotIdx, 1)] = newsItem;
        setIntlData({ ...intlData, strait_items: next });
      }
    }
  };

  if (error) {
    return (
      <div className="w-full max-w-2xl mx-auto px-4 py-16">
        <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-6 text-center">
          <h2 className="text-lg font-bold text-white">無法載入每日圖卡資料</h2>
          <p className="text-xs text-slate-300 mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot || !weatherData || !intlData || !plaData) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 py-20 text-center text-amber-300 text-sm font-bold">
        正在載入迅雷戰情每日圖卡資料（湖口氣象、國際軍事新聞、解放軍公開動態）...
      </div>
    );
  }

  const candidateList =
    activeCard === 'pla_analysis'
      ? [...snapshot.candidate_pools.pla_cn, ...snapshot.candidate_pools.strait].slice(0, 12)
      : snapshot.candidate_pools[candidateBucket] || [];

  const isThunderCanvasActive = activeCard === 'weather';
  const canAccessActiveCard = isThunderCanvasActive || isActiveUser;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#060b14]">
      {/* 獨立系統頂欄（完全獨立於主戰情系統，無跨系統分頁列） */}
      <header className="sticky top-0 z-40 border-b border-[#2A4B7C] bg-[#0A1628]/96 backdrop-blur-md">
        <div className="max-w-[1680px] mx-auto px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1 shrink-0" aria-hidden="true">
              <span className="block w-1.5 h-5 bg-[#C81E2B] -skew-x-18" />
              <span className="block w-1.5 h-5 bg-[#C81E2B] -skew-x-18" />
            </span>
            <h1 className="text-sm sm:text-lg font-black tracking-wide text-white truncate">
              迅雷戰情｜每日情報圖卡產製系統
            </h1>
            <span className="hidden md:inline-block font-mono-num text-[11px] px-2 py-0.5 rounded bg-[#162A4A] border border-[#2A4B7C] text-slate-300">
              {weatherLiveSource === 'live' ? '⚡ 即時直連：' : '同步：'}
              {snapshot.display_time}
            </span>
          </div>

          <div className="w-full sm:w-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
            {isThunderCanvasActive && (
              <button
                type="button"
                disabled={weatherRefreshing}
                onClick={() => void applyLiveWeather(snapshot)}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-emerald-400/60 bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-60 text-[11px] sm:text-xs font-bold text-emerald-200 transition cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${weatherRefreshing ? 'animate-spin' : ''}`} />
                {weatherRefreshing ? '更新中...' : '即時更新氣象'}
              </button>
            )}
            {canAccessActiveCard && (
              <button
                type="button"
                onClick={() => openPromptModal()}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#FFC72C]/70 bg-[#FFC72C]/15 hover:bg-[#FFC72C] hover:text-[#0A1628] text-[11px] sm:text-xs font-black text-[#FFC72C] transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                一鍵生成 AI 提示詞
              </button>
            )}
            {canAccessActiveCard && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#2A4B7C] bg-[#0F2342] hover:bg-[#162A4A] text-[11px] sm:text-xs font-bold text-slate-200 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                恢復自動內容
              </button>
            )}
            {!isThunderCanvasActive && isActiveUser && (
              <button
                type="button"
                onClick={handleExportPng}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#FFC72C] hover:bg-amber-300 disabled:opacity-60 text-[#0A1628] font-black text-xs sm:text-sm cursor-pointer shadow"
              >
                <Download className="w-4 h-4" />
                {exporting ? '正在合成高清 PNG...' : '一鍵下載高清 PNG（1080px × 2x）'}
              </button>
            )}
            <S1UserBadge />
          </div>
        </div>
      </header>

      <main className="w-full max-w-[1680px] mx-auto px-3 sm:px-5 py-4 space-y-4 overflow-x-clip">
        {exportError && (
          <div className="app-widget rounded-xl border border-red-500/60 bg-red-950/50 px-4 py-2.5 text-xs text-red-100 flex items-center justify-between gap-2">
            <span>⚠️ PNG 產製失敗：{exportError}</span>
            <button type="button" onClick={() => setExportError(null)} className="text-red-200 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        {/* 圖卡選擇與落款設定條 */}
        <section className="app-widget rounded-xl bg-[#0A1628]/90 border border-[#2A4B7C] p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="grid grid-cols-3 sm:inline-flex rounded-lg border border-[#2A4B7C] bg-[#081221] p-1 text-xs gap-1">
            {(
              [
                ['weather', '每日氣象戰情圖卡', '氣象圖卡', CloudSun],
                ['intl_news', '國際軍事新聞圖卡', '軍事新聞', Newspaper],
                ['pla_analysis', '共情敵情研析圖卡', '敵情研析', FileSearch]
              ] as const
            ).map(([id, fullLabel, mobileLabel, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveCard(id);
                  if (id === 'pla_analysis') setCandidateBucket('pla_cn');
                  else if (id === 'intl_news') setCandidateBucket('intl');
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2 sm:py-1.5 rounded-md font-bold transition cursor-pointer ${
                  activeCard === id
                    ? 'bg-[#C81E2B] text-white'
                    : 'text-slate-300 hover:text-white hover:bg-[#162A4A]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden whitespace-nowrap">{mobileLabel}</span>
                <span className="hidden sm:inline whitespace-nowrap">{fullLabel}</span>
                {id !== 'weather' && !isActiveUser && (
                  <Lock className="w-3 h-3 shrink-0 opacity-80" aria-label="需登入" />
                )}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5 bg-[#081221] border border-[#2A4B7C] rounded-lg px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => setShowFooter((v) => !v)}
                title={showFooter ? '隱藏右下角落款' : '顯示右下角落款'}
                className="text-[#FFC72C] hover:text-white cursor-pointer"
              >
                {showFooter ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
              </button>
              <span className="text-slate-400">落款：</span>
              <input
                type="text"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                aria-label="圖卡右下角單位落款"
                placeholder="迅雷部隊關心您"
                className="bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none w-32 font-bold"
              />
            </div>

            <span className="text-[11px] font-mono-num px-2.5 py-1.5 rounded-lg bg-[#162A4A]/70 text-slate-200 border border-[#2A4B7C]">
              摘要模式：{snapshot.ai_mode.startsWith('gemini') ? snapshot.ai_mode : '公開 RSS 自動整理'}
            </span>
          </div>
        </section>

        {/* 每日天氣資訊圖卡：免登入公開存取 ＋ 即時直連更新；其餘軍事新聞與敵情研析須經 Project S1 帳號驗證 */}
        {isThunderCanvasActive ? (
          <ThunderCardPanel
            snapshot={snapshot}
            weatherData={weatherData}
            loading={!snapshot || weatherRefreshing}
            loadError={error}
            footerText={footerText}
            showFooter={showFooter}
            resetSignal={weatherResetSignal}
            onOverridesChange={setWeatherOverrides}
          />
        ) : (
        <S1AuthGate
          variant="inline"
          sectionTitle={activeCard === 'intl_news' ? '國際軍事新聞圖卡' : '共情敵情研析圖卡'}
          showWeatherLink={false}
        >
        {intelError ? (
          <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-6 text-center max-w-lg mx-auto my-8">
            <h2 className="text-base font-bold text-white">無法讀取受保護情資快照</h2>
            <p className="text-xs text-slate-300 mt-2">{intelError}</p>
          </div>
        ) : !intelLoaded ? (
          <div className="py-16 text-center text-sky-300 text-sm font-bold">
            已驗證 Project S1 權限，正在從加密情資庫載入軍事新聞與共情研析...
          </div>
        ) : (
        /* 國際軍事新聞／共情敵情研析：1080px 預覽 ＋ 右側快速編輯與新聞候選池 */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          <section className="xl:col-span-7 app-widget rounded-xl bg-[#0A1628]/90 border border-[#2A4B7C] p-3.5 flex flex-col items-center gap-3">
            {activeCard === 'intl_news' ? (
              <div className="w-full space-y-2.5 border-b border-[#2A4B7C]/70 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-black text-white">
                      國際・軍事新聞圖卡（六款大字模板・手機直讀優化）
                    </div>
                    <div className="font-mono-num text-[11px] text-[#FFC72C] mt-0.5">
                      1080 × {measuredHeight} px（匯出 2x = 2160 × {measuredHeight * 2} px）
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openPromptModal(intlTheme)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#FFC72C]/70 bg-[#FFC72C]/15 hover:bg-[#FFC72C] hover:text-[#0A1628] text-xs font-black text-[#FFC72C] transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      生成 AI 提示詞
                    </button>
                    <button
                      type="button"
                      onClick={handleExportPng}
                      disabled={exporting}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FFC72C] hover:bg-amber-300 disabled:opacity-60 text-[#0A1628] font-black text-xs cursor-pointer shadow"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {exporting ? '合成中...' : '下載高清 PNG'}
                    </button>
                  </div>
                </div>

                {/* 六款視覺模板切換（手機 3×2、桌機 6 欄，與天氣頁操作一致） */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {INTL_NEWS_THEMES.map((t) => {
                    const active = intlTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => handleSelectIntlTheme(t.id)}
                        title={t.tagline}
                        className={`px-2 py-2 rounded-lg border text-xs font-black transition cursor-pointer truncate ${
                          active
                            ? 'bg-[#FFC72C]/15 text-[#FFC72C] border-[#FFC72C] shadow-[0_0_0_1px_#FFC72C]'
                            : 'bg-[#081221] text-slate-200 border-[#2A4B7C] hover:bg-[#162A4A]'
                        }`}
                      >
                        {t.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* 版面密度（大字精要 vs 完整詳報）＋ 國防部 3 日共軍表開關 */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="inline-flex rounded-lg bg-[#081221] border border-[#2A4B7C] p-0.5">
                    <button
                      type="button"
                      aria-pressed={intlDensity === 'compact_large'}
                      onClick={() => setIntlDensity('compact_large')}
                      className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                        intlDensity === 'compact_large'
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      大字精要版（對標範例）
                    </button>
                    <button
                      type="button"
                      aria-pressed={intlDensity === 'full_detail'}
                      onClick={() => setIntlDensity('full_detail')}
                      className={`px-2.5 py-1 rounded-md font-bold transition cursor-pointer ${
                        intlDensity === 'full_detail'
                          ? 'bg-sky-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      完整詳報版（含共軍表）
                    </button>
                  </div>

                  {intlDensity === 'compact_large' && (
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#081221] border border-[#2A4B7C] text-slate-200 font-semibold cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={showMndOnCompact}
                        onChange={(e) => setShowMndOnCompact(e.target.checked)}
                        className="accent-[#FFC72C]"
                      />
                      附國防部 3 日共軍表
                    </label>
                  )}
                </div>
              </div>
            ) : (
              <div className="w-full flex items-center justify-between text-xs text-slate-300">
                <span className="font-bold text-white">迅雷戰情圖卡即時預覽（畫布固定寬度 1080px）</span>
                <span className="font-mono-num text-[#FFC72C]">
                  1080 × {measuredHeight} px（匯出 2x = 2160 × {measuredHeight * 2} px）
                </span>
              </div>
            )}

            <div
              ref={previewWrapRef}
              className="w-full flex justify-center overflow-hidden"
              style={{ height: `${Math.ceil(measuredHeight * previewScale) + 12}px` }}
            >
              <div
                style={{
                  width: `${CARD_WIDTH}px`,
                  transform: `scale(${previewScale})`,
                  transformOrigin: 'top center'
                }}
              >
                <div ref={exportNodeRef} data-card-export-root="true" style={{ width: `${CARD_WIDTH}px` }}>
                  {activeCard === 'intl_news' && (
                    <IntlNewsCardTemplate
                      data={intlData}
                      candidatePools={snapshot.candidate_pools}
                      footerText={footerText}
                      showFooter={showFooter}
                      themeId={intlTheme}
                      density={intlDensity}
                      showMndTable={showMndOnCompact}
                    />
                  )}
                  {activeCard === 'pla_analysis' && (
                    <PlaAnalysisCardTemplate
                      data={plaData}
                      candidatePool={[...snapshot.candidate_pools.pla_cn, ...snapshot.candidate_pools.strait]}
                      footerText={footerText}
                      showFooter={showFooter}
                    />
                  )}
                </div>
              </div>
            </div>
          </section>

          <div className="xl:col-span-5 space-y-3.5 min-w-0">

            {activeCard === 'intl_news' && (
              <section className="app-widget rounded-xl bg-[#0A1628]/90 border border-[#2A4B7C] p-4 space-y-3 text-xs">
                <h2 className="text-sm font-bold text-white">國際軍事新聞編修（已自動去重並精簡標題）</h2>

                {(
                  [
                    ['一、國際現勢（3 則）', 'intl_items', intlData.intl_items],
                    ['二、亞太動態（3 則）', 'indopac_items', intlData.indopac_items],
                    ['三、兩岸軍情（2 則）', 'strait_items', intlData.strait_items]
                  ] as const
                ).map(([secTitle, key, list]) => (
                  <div key={key} className="space-y-1.5 pt-2 border-t border-[#2A4B7C]/60 first:border-t-0 first:pt-0">
                    <div className="font-bold text-[#FFC72C]">{secTitle}</div>
                    {list.map((item, idx) => (
                      <div key={idx} className="grid grid-cols-1 gap-1 bg-[#081221] p-2 rounded-lg border border-[#2A4B7C]/70">
                        <input
                          value={item.title}
                          onChange={(e) => {
                            const next = [...list];
                            next[idx] = { ...next[idx], title: e.target.value };
                            setIntlData({ ...intlData, [key]: next });
                          }}
                          className="rounded bg-[#0A1628] border border-[#2A4B7C] px-2 py-1 text-[#FFC72C] font-bold"
                        />
                        <textarea
                          rows={2}
                          value={item.body}
                          onChange={(e) => {
                            const next = [...list];
                            next[idx] = { ...next[idx], body: e.target.value };
                            setIntlData({ ...intlData, [key]: next });
                          }}
                          className="rounded bg-[#0A1628] border border-[#2A4B7C] px-2 py-1 text-slate-200"
                        />
                      </div>
                    ))}
                  </div>
                ))}

                <div className="space-y-1.5 pt-2 border-t border-[#2A4B7C]/60">
                  <div className="font-bold text-[#FFC72C]">四、情報研析與綜合判斷</div>
                  {intlData.analysis.map((a, idx) => (
                    <div key={idx} className="flex gap-1.5">
                      <input
                        value={a.region}
                        onChange={(e) => {
                          const next = [...intlData.analysis];
                          next[idx] = { ...next[idx], region: e.target.value };
                          setIntlData({ ...intlData, analysis: next });
                        }}
                        className="w-24 shrink-0 rounded bg-[#081221] border border-[#2A4B7C] px-2 py-1 text-[#FFC72C] font-bold"
                      />
                      <input
                        value={a.text}
                        onChange={(e) => {
                          const next = [...intlData.analysis];
                          next[idx] = { ...next[idx], text: e.target.value };
                          setIntlData({ ...intlData, analysis: next });
                        }}
                        className="flex-1 min-w-0 rounded bg-[#081221] border border-[#2A4B7C] px-2 py-1 text-slate-100"
                      />
                    </div>
                  ))}
                  <input
                    value={intlData.judgment}
                    onChange={(e) => setIntlData({ ...intlData, judgment: e.target.value })}
                    className="w-full rounded bg-[#C81E2B]/25 border border-[#C81E2B] px-2.5 py-1.5 text-[#FFC72C] font-bold"
                  />
                </div>
              </section>
            )}

            {activeCard === 'pla_analysis' && (
              <section className="app-widget rounded-xl bg-[#0A1628]/90 border border-[#2A4B7C] p-4 space-y-3 text-xs">
                <h2 className="text-sm font-bold text-white">共情敵情研析編修（事實與研析分列）</h2>
                <div className="grid grid-cols-1 gap-2">
                  <input
                    value={plaData.topic_title}
                    onChange={(e) => setPlaData({ ...plaData, topic_title: e.target.value })}
                    className="w-full rounded bg-[#081221] border border-[#2A4B7C] px-2.5 py-1.5 text-white font-bold"
                  />
                  <input
                    value={plaData.topic_subtitle}
                    onChange={(e) => setPlaData({ ...plaData, topic_subtitle: e.target.value })}
                    className="w-full rounded bg-[#081221] border border-[#2A4B7C] px-2.5 py-1.5 text-slate-200"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="font-bold text-[#FFC72C]">解放軍公開新聞（3 則）</div>
                  {plaData.public_news.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-1 bg-[#081221] p-2 rounded-lg border border-[#2A4B7C]/70">
                      <input
                        value={item.title}
                        onChange={(e) => {
                          const next = [...plaData.public_news];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setPlaData({ ...plaData, public_news: next });
                        }}
                        className="rounded bg-[#0A1628] border border-[#2A4B7C] px-2 py-1 text-[#FFC72C] font-bold"
                      />
                      <textarea
                        rows={2}
                        value={item.body}
                        onChange={(e) => {
                          const next = [...plaData.public_news];
                          next[idx] = { ...next[idx], body: e.target.value };
                          setPlaData({ ...plaData, public_news: next });
                        }}
                        className="rounded bg-[#0A1628] border border-[#2A4B7C] px-2 py-1 text-slate-200"
                      />
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="font-bold text-[#FFC72C]">情報研析</div>
                  {plaData.analysis.map((line, idx) => (
                    <textarea
                      key={idx}
                      rows={2}
                      value={line}
                      onChange={(e) => {
                        const next = [...plaData.analysis];
                        next[idx] = e.target.value;
                        setPlaData({ ...plaData, analysis: next });
                      }}
                      className="w-full rounded bg-[#081221] border border-[#2A4B7C] px-2.5 py-1.5 text-slate-100"
                    />
                  ))}
                </div>
              </section>
            )}

            <section className="app-widget rounded-xl bg-[#0A1628]/90 border border-[#2A4B7C] p-4 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-white">今日即時公開新聞候選池（點按鈕替換上卡）</h2>
                  {activeCard === 'intl_news' && (
                    <div className="inline-flex rounded-lg border border-[#2A4B7C] bg-[#081221] p-0.5 text-[11px]">
                      {(
                        [
                          ['intl', '國際現勢'],
                          ['indopac', '亞太動態'],
                          ['strait', '兩岸軍情']
                        ] as const
                      ).map(([b, lbl]) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() => setCandidateBucket(b)}
                          className={`px-2 py-1 rounded font-bold cursor-pointer ${
                            candidateBucket === b ? 'bg-[#C81E2B] text-white' : 'text-slate-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="max-h-72 overflow-y-auto space-y-1.5 pr-1">
                  {candidateList.map((cand, i) => (
                    <div
                      key={`${cand.title}-${i}`}
                      className="rounded-lg bg-[#081221] border border-[#2A4B7C]/70 p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-slate-100 font-semibold leading-snug">{cand.title}</div>
                        <div className="text-[10px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>{cand.date_short || '近期'}</span>
                          <span>來源：{cand.source}</span>
                          {safeExternalUrl(cand.url) && (
                            <a
                              href={safeExternalUrl(cand.url)!}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 text-sky-400 hover:underline"
                            >
                              原文 <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {[0, 1, 2]
                          .slice(0, activeCard === 'intl_news' && candidateBucket === 'strait' ? 2 : 3)
                          .map((slot) => (
                            <button
                              key={slot}
                              type="button"
                              onClick={() => applyCandidateToSlot(cand, slot)}
                              className="px-2 py-1 rounded bg-[#162A4A] hover:bg-[#FFC72C] hover:text-[#0A1628] text-slate-100 border border-[#2A4B7C] font-bold text-[10px] cursor-pointer transition"
                            >
                              放入#{slot + 1}
                            </button>
                          ))}
                      </div>
                    </div>
                  ))}
              </div>
            </section>
          </div>
        </div>
        )}
        </S1AuthGate>
        )}
      </main>

      {/* 一鍵生成 AI 繪圖提示詞彈窗（支援 6 種風格切換／隨機抽風與跨裝置一鍵複製） */}
      {promptModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="一鍵生成 AI 繪圖提示詞"
        >
          <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-[#0A1628] border border-[#2A4B7C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-[#2A4B7C] flex items-center justify-between gap-2 bg-[#0F2342]">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-5 h-5 text-[#FFC72C] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-black text-white truncate">
                    一鍵生成 AI 繪圖提示詞（自動帶入當日實測與手動研判）
                  </div>
                  <div className="text-[11px] text-slate-300">
                    複製後可直接貼至 Gemini、ChatGPT、Nano Banana 等 AI 繪圖工具變換版面風格
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPromptModalOpen(false)}
                className="p-1.5 rounded-lg bg-[#081221] text-slate-300 hover:text-white border border-[#2A4B7C] cursor-pointer"
                aria-label="關閉提示詞視窗"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 space-y-3 overflow-y-auto flex-1 bg-[#081221]">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-slate-200">選擇視覺設計方向（避免每天版面重複）：</span>
                  <button
                    type="button"
                    onClick={handleRandomPromptStyle}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#162A4A] hover:bg-[#1e3a66] border border-[#2A4B7C] text-[#FFC72C] font-bold cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    隨機換一種風格
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-xs">
                  {getPromptStylesForCard(activeCard).map((st) => {
                    const active = promptStyleId === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => openPromptModal(st.id)}
                        className={`px-2.5 py-2 rounded-lg border font-bold text-left transition cursor-pointer ${
                          active
                            ? 'bg-[#FFC72C] text-[#0A1628] border-[#FFC72C]'
                            : 'bg-[#0A1628] text-slate-200 border-[#2A4B7C] hover:bg-[#162A4A]'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <textarea
                ref={promptTextareaRef}
                rows={15}
                value={promptDraft}
                onChange={(e) => setPromptDraft(e.target.value)}
                aria-label="AI 繪圖提示詞內容"
                className="w-full rounded-xl bg-[#0A1628] border border-[#2A4B7C] p-3 text-xs sm:text-sm text-slate-100 leading-relaxed font-sans focus:outline-none focus:border-[#FFC72C]"
              />
            </div>

            <div className="px-4 py-3 border-t border-[#2A4B7C] bg-[#0F2342] flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-300">
                可於上方文字框直接微調後再複製，所有數值與重疊時段已鎖定實測結果。
              </span>
              <button
                type="button"
                onClick={handleCopyPrompt}
                className={`inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg font-black text-xs sm:text-sm transition cursor-pointer ${
                  promptCopied
                    ? 'bg-[#10B981] text-[#0A1628]'
                    : 'bg-[#FFC72C] hover:bg-amber-300 text-[#0A1628]'
                }`}
              >
                {promptCopied ? (
                  <>
                    <Check className="w-4 h-4" />
                    已複製提示詞！可直接貼上
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    一鍵複製完整提示詞
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 匯出結果彈窗：專解 iPhone Chrome/Safari 封鎖 async 下載，支援系統分享直傳 LINE、長按存相簿與一鍵下載 */}
      {exportedResult && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="高清 PNG 圖卡產製完成"
        >
          <div className="w-full max-w-lg max-h-[92vh] rounded-2xl bg-[#0A1628] border border-[#2A4B7C] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-4 py-3 border-b border-[#2A4B7C] flex items-center justify-between gap-2 bg-[#0F2342]">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-black text-white truncate">高清 PNG 圖卡已產製完成</div>
                  <div className="font-mono-num text-[11px] text-slate-300">
                    解析度：{exportedResult.width} × {exportedResult.height} px
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExportedResult(null)}
                className="p-1.5 rounded-lg bg-[#081221] text-slate-300 hover:text-white border border-[#2A4B7C] cursor-pointer"
                aria-label="關閉預覽視窗"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-[#081221] overflow-y-auto flex-1 flex flex-col items-center gap-2">
              <div className="text-xs text-[#FFC72C] font-bold text-center">
                iPhone／手機用戶：可點下方「分享／儲存照片」直傳 LINE，或直接長按下方圖片儲存至相簿
              </div>
              <img
                src={exportedResult.objectUrl}
                alt={exportedResult.filename}
                className="w-full max-w-[360px] h-auto rounded-lg border border-[#2A4B7C]"
              />
            </div>

            <div className="p-3 border-t border-[#2A4B7C] bg-[#0F2342] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#FFC72C] hover:bg-amber-300 text-[#0A1628] font-black text-xs sm:text-sm cursor-pointer"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                分享／儲存照片
              </button>
              <a
                href={exportedResult.objectUrl}
                download={exportedResult.filename}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#162A4A] hover:bg-[#1e3a66] text-white border border-[#2A4B7C] font-bold text-xs sm:text-sm"
              >
                <Download className="w-4 h-4 shrink-0" />
                下載 PNG 檔案
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
