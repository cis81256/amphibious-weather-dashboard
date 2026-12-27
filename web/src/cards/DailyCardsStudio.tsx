import React, { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  CloudSun,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSearch,
  Moon,
  Newspaper,
  RotateCcw,
  Sparkles,
  Sun
} from 'lucide-react';
import type {
  CandidateNewsItem,
  CardKind,
  CardTheme,
  DailyCardsSnapshot,
  HukouWeatherCardData,
  IntlNewsCardData,
  NewsItem,
  PlaAnalysisCardData
} from './types';
import { WeatherCardTemplate } from './WeatherCardTemplate';
import { IntlNewsCardTemplate } from './IntlNewsCardTemplate';
import { PlaAnalysisCardTemplate } from './PlaAnalysisCardTemplate';

const CARD_WIDTH = 540;

export const DailyCardsStudio: React.FC = () => {
  const [snapshot, setSnapshot] = useState<DailyCardsSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeCard, setActiveCard] = useState<CardKind>('weather');
  const [theme, setTheme] = useState<CardTheme>('light');
  const [footerText, setFooterText] = useState('迅雷部隊關心您');
  const [showFooter, setShowFooter] = useState(true);
  const [exporting, setExporting] = useState(false);

  // 可在網頁現場微調的三張圖卡編輯狀態
  const [weatherData, setWeatherData] = useState<HukouWeatherCardData | null>(null);
  const [intlData, setIntlData] = useState<IntlNewsCardData | null>(null);
  const [plaData, setPlaData] = useState<PlaAnalysisCardData | null>(null);
  const [candidateBucket, setCandidateBucket] = useState<'intl' | 'indopac' | 'strait' | 'pla_cn'>('intl');

  // 預覽區等比縮放（確保手機 390px 直式也 100% 不超界）
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const exportNodeRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(1);
  const [measuredHeight, setMeasuredHeight] = useState(960);

  useEffect(() => {
    let cancelled = false;
    const url = `${import.meta.env.BASE_URL}data/daily_cards.json`;
    fetch(url, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<DailyCardsSnapshot>;
      })
      .then((data) => {
        if (cancelled) return;
        setSnapshot(data);
        setWeatherData(structuredClone(data.hukou_weather));
        setIntlData(structuredClone(data.intl_news));
        setPlaData(structuredClone(data.pla_analysis));
        if (data.default_footer) setFooterText(data.default_footer);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const updateScale = () => {
      const wrap = previewWrapRef.current;
      const card = exportNodeRef.current;
      if (wrap) {
        const avail = Math.max(260, wrap.clientWidth - 4);
        setPreviewScale(Math.min(1, avail / CARD_WIDTH));
      }
      if (card) {
        setMeasuredHeight(card.scrollHeight || 960);
      }
    };
    updateScale();
    const timer = window.setTimeout(updateScale, 120);
    window.addEventListener('resize', updateScale);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', updateScale);
    };
  }, [activeCard, theme, weatherData, intlData, plaData, showFooter, footerText]);

  const handleReset = () => {
    if (!snapshot) return;
    setWeatherData(structuredClone(snapshot.hukou_weather));
    setIntlData(structuredClone(snapshot.intl_news));
    setPlaData(structuredClone(snapshot.pla_analysis));
    setFooterText(snapshot.default_footer || '迅雷部隊關心您');
    setShowFooter(true);
  };

  const handleExportPng = async () => {
    if (!exportNodeRef.current || !snapshot) return;
    setExporting(true);
    try {
      const dateCode = snapshot.roc_date.replace(/\.$/, '').replace(/\./g, '');
      const cardNameMap: Record<CardKind, string> = {
        weather: '新竹湖口天氣概述',
        intl_news: '國際軍事新聞',
        pla_analysis: '共情敵情研析'
      };
      const themeName = theme === 'light' ? '白底清晰版' : '深藍戰術版';
      const dataUrl = await toPng(exportNodeRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        width: CARD_WIDTH,
        backgroundColor: theme === 'light' ? '#ffffff' : '#061124'
      });
      const a = document.createElement('a');
      a.download = `${dateCode}_${cardNameMap[activeCard]}_${themeName}.png`;
      a.href = dataUrl;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      alert(`PNG 匯出失敗：${err instanceof Error ? err.message : '未知錯誤'}`);
    } finally {
      setExporting(false);
    }
  };

  const applyCandidateToSlot = (cand: CandidateNewsItem, slotIdx: number) => {
    const newsItem: NewsItem = {
      title: cand.title.length > 22 ? `${cand.title.slice(0, 21)}…` : cand.title,
      body: `${cand.date_short ? `${cand.date_short} ` : ''}${cand.title}。（來源：${cand.source}）`,
      source: cand.source,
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
      <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-10">
        <div className="app-widget rounded-xl border border-red-500/40 bg-red-950/30 p-6 text-center max-w-lg mx-auto">
          <h2 className="text-lg font-bold text-white">無法載入每日圖卡資料</h2>
          <p className="text-xs text-slate-300 mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot || !weatherData || !intlData || !plaData) {
    return (
      <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-16 text-center text-sky-300 text-sm">
        正在載入每日圖卡自動抓取資料（湖口氣象、國際軍事新聞、解放軍公開動態）...
      </div>
    );
  }

  const candidateList =
    activeCard === 'pla_analysis'
      ? [...snapshot.candidate_pools.pla_cn, ...snapshot.candidate_pools.strait].slice(0, 12)
      : snapshot.candidate_pools[candidateBucket] || [];

  return (
    <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-3 space-y-3.5 overflow-x-clip">
      {/* 控制列：選圖卡 ＋ 雙風格切換 ＋ 落款設定 ＋ 一鍵匯出 1080px PNG */}
      <section className="app-widget rounded-xl bg-[#0a1324]/95 border border-slate-700/80 p-3.5 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-white">
                每日情報圖卡產製中心（固定模板・零錯字・一鍵匯出 1080px PNG）
              </h2>
              <span className="text-[10px] sm:text-[11px] font-mono-num px-2 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/35">
                同步：{snapshot.display_time}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1">
              系統每日 06:03 自動抓齊湖口氣象、觀音日出潮汐重疊、國際軍事與解放軍公開新聞並連動國防部 06:00 統計；右側可即時微調文字或替換候選新聞，點選匯出即可傳送群組。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0d1729] hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              恢復自動內容
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shadow"
            >
              <Download className="w-4 h-4" />
              {exporting ? '正在合成高清 PNG...' : '下載高清 PNG 圖卡'}
            </button>
          </div>
        </div>

        {/* 選卡 ＋ 風格切換 ＋ 單位落款 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pt-2 border-t border-slate-800">
          <div className="grid grid-cols-3 sm:inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5 text-xs gap-0.5">
            {(
              [
                ['weather', '新竹湖口天氣', CloudSun],
                ['intl_news', '國際軍事新聞', Newspaper],
                ['pla_analysis', '共情敵情研析', FileSearch]
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveCard(id);
                  if (id === 'pla_analysis') setCandidateBucket('pla_cn');
                  else if (id === 'intl_news') setCandidateBucket('intl');
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-md font-bold transition cursor-pointer ${
                  activeCard === id ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* 雙風格一鍵切換 */}
            <div className="inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                  theme === 'light' ? 'bg-white text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                白底清晰版
              </button>
              <button
                type="button"
                onClick={() => setTheme('tactical')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-bold cursor-pointer ${
                  theme === 'tactical' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                深藍戰術版
              </button>
            </div>

            {/* 單位落款輸入與顯示開關 */}
            <div className="inline-flex items-center gap-1.5 bg-[#0d1729] border border-slate-700 rounded-lg px-2 py-1">
              <button
                type="button"
                onClick={() => setShowFooter((v) => !v)}
                title={showFooter ? '隱藏右下角落款' : '顯示右下角落款'}
                className="text-sky-300 hover:text-white cursor-pointer"
              >
                {showFooter ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5 text-slate-500" />}
              </button>
              <input
                type="text"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                aria-label="圖卡右下角單位落款"
                placeholder="單位落款（可留空）"
                className="bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none w-32"
              />
            </div>

            <span className="text-[11px] font-mono-num px-2 py-1 rounded bg-slate-800/90 text-slate-300 border border-slate-700">
              摘要引擎：{snapshot.ai_mode.startsWith('gemini') ? `Gemini AI (${snapshot.ai_mode})` : '免費 RSS 自動整理'}
            </span>
          </div>
        </div>
      </section>

      {/* 主工作區：左側固定模板預覽 ＋ 右側即時文字編修與候選新聞挑選池 */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* 左側：9:16 圖卡即時預覽（手機自動等比縮放，絕不超出螢幕寬度） */}
        <div className="xl:col-span-6 app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3 sm:p-4 flex flex-col items-center">
          <div className="w-full flex items-center justify-between text-xs text-slate-400 mb-2.5">
            <span className="font-bold text-slate-200">圖卡即時預覽（匯出寬度 1080px 高清 PNG）</span>
            <span className="font-mono-num">
              {theme === 'light' ? '白底紅藍框清晰版' : '深藍戰術科技版'}
            </span>
          </div>

          <div
            ref={previewWrapRef}
            className="w-full flex justify-center overflow-hidden"
            style={{ height: `${Math.ceil(measuredHeight * previewScale) + 8}px` }}
          >
            <div
              style={{
                width: `${CARD_WIDTH}px`,
                transform: `scale(${previewScale})`,
                transformOrigin: 'top center'
              }}
            >
              <div ref={exportNodeRef} style={{ width: `${CARD_WIDTH}px` }}>
                {activeCard === 'weather' && (
                  <WeatherCardTemplate
                    data={weatherData}
                    theme={theme}
                    footerText={footerText}
                    showFooter={showFooter}
                  />
                )}
                {activeCard === 'intl_news' && (
                  <IntlNewsCardTemplate
                    data={intlData}
                    theme={theme}
                    footerText={footerText}
                    showFooter={showFooter}
                  />
                )}
                {activeCard === 'pla_analysis' && (
                  <PlaAnalysisCardTemplate
                    data={plaData}
                    theme={theme}
                    footerText={footerText}
                    showFooter={showFooter}
                  />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 右側：科長快速潤稿編修區 ＋ 今日即時 RSS 候選新聞一鍵帶入 */}
        <div className="xl:col-span-6 space-y-3.5 min-w-0">
          {/* A. 新竹湖口天氣編修面板 */}
          {activeCard === 'weather' && (
            <section className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-white">湖口天氣圖卡微調（數據已自動計算，可覆寫潤稿）</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-400">地點標題</span>
                  <input
                    value={weatherData.location}
                    onChange={(e) => setWeatherData({ ...weatherData, location: e.target.value })}
                    className="w-full rounded bg-[#0d1729] border border-slate-700 px-2 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">天氣型態</span>
                  <input
                    value={weatherData.condition}
                    onChange={(e) => setWeatherData({ ...weatherData, condition: e.target.value })}
                    className="w-full rounded bg-[#0d1729] border border-slate-700 px-2 py-1.5 text-white"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">風向風力</span>
                  <input
                    value={weatherData.wind_text}
                    onChange={(e) => setWeatherData({ ...weatherData, wind_text: e.target.value })}
                    className="w-full rounded bg-[#0d1729] border border-slate-700 px-2 py-1.5 text-white"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <div className="text-slate-300 font-bold">綜合分析與判斷（3 條）</div>
                {weatherData.analysis_points.map((pt, idx) => (
                  <textarea
                    key={idx}
                    rows={2}
                    value={pt}
                    onChange={(e) => {
                      const next = [...weatherData.analysis_points];
                      next[idx] = e.target.value;
                      setWeatherData({ ...weatherData, analysis_points: next });
                    }}
                    className="w-full rounded bg-[#0d1729] border border-slate-700 px-2.5 py-1.5 text-slate-100 leading-relaxed"
                  />
                ))}
              </div>

              <label className="block space-y-1">
                <span className="text-slate-300 font-bold">底部黃條提醒字句</span>
                <input
                  value={weatherData.headline_tip}
                  onChange={(e) => setWeatherData({ ...weatherData, headline_tip: e.target.value })}
                  className="w-full rounded bg-[#0d1729] border border-slate-700 px-2.5 py-1.5 text-amber-200 font-bold"
                />
              </label>

              <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-2.5 text-[11px] text-slate-300 leading-relaxed">
                <strong>自動公式說明：</strong>中暑危險係數採國軍公式「最高溫 + 相對濕度 × 0.1」（&lt;30 安全、30–34 注意、35–39 警戒、≥40 危險）；桃園觀音重疊時段自動求「日出後 1–3 小時」與「高潮前 2–3 小時」之精準分鐘交集。
              </div>
            </section>
          )}

          {/* B. 國際軍事新聞編修面板 */}
          {activeCard === 'intl_news' && (
            <section className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-white">國際軍事新聞圖卡編修（兩岸數據表自動帶入國防部公告）</h3>

              {(
                [
                  ['國際現勢（3 則）', 'intl_items', intlData.intl_items],
                  ['亞太動態（3 則）', 'indopac_items', intlData.indopac_items],
                  ['兩岸軍情新聞（2 則）', 'strait_items', intlData.strait_items]
                ] as const
              ).map(([secTitle, key, list]) => (
                <div key={key} className="space-y-1.5 pt-2 border-t border-slate-800 first:border-t-0 first:pt-0">
                  <div className="font-bold text-sky-300">{secTitle}</div>
                  {list.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-1 gap-1 bg-[#0d182d] p-2 rounded-lg border border-slate-800">
                      <input
                        value={item.title}
                        onChange={(e) => {
                          const next = [...list];
                          next[idx] = { ...next[idx], title: e.target.value };
                          setIntlData({ ...intlData, [key]: next });
                        }}
                        className="rounded bg-[#08101e] border border-slate-700 px-2 py-1 text-amber-200 font-bold"
                      />
                      <textarea
                        rows={2}
                        value={item.body}
                        onChange={(e) => {
                          const next = [...list];
                          next[idx] = { ...next[idx], body: e.target.value };
                          setIntlData({ ...intlData, [key]: next });
                        }}
                        className="rounded bg-[#08101e] border border-slate-700 px-2 py-1 text-slate-200"
                      />
                    </div>
                  ))}
                </div>
              ))}

              <div className="space-y-1.5 pt-2 border-t border-slate-800">
                <div className="font-bold text-sky-300">分區情報研析與綜合判斷</div>
                {intlData.analysis.map((a, idx) => (
                  <div key={idx} className="flex gap-1.5">
                    <input
                      value={a.region}
                      onChange={(e) => {
                        const next = [...intlData.analysis];
                        next[idx] = { ...next[idx], region: e.target.value };
                        setIntlData({ ...intlData, analysis: next });
                      }}
                      className="w-24 shrink-0 rounded bg-[#0d1729] border border-slate-700 px-2 py-1 text-amber-200 font-bold"
                    />
                    <input
                      value={a.text}
                      onChange={(e) => {
                        const next = [...intlData.analysis];
                        next[idx] = { ...next[idx], text: e.target.value };
                        setIntlData({ ...intlData, analysis: next });
                      }}
                      className="flex-1 min-w-0 rounded bg-[#0d1729] border border-slate-700 px-2 py-1 text-slate-100"
                    />
                  </div>
                ))}
                <input
                  value={intlData.judgment}
                  onChange={(e) => setIntlData({ ...intlData, judgment: e.target.value })}
                  className="w-full rounded bg-red-950/50 border border-red-500/50 px-2.5 py-1.5 text-red-100 font-bold"
                />
              </div>
            </section>
          )}

          {/* C. 共情敵情研析編修面板 */}
          {activeCard === 'pla_analysis' && (
            <section className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3 text-xs">
              <h3 className="text-sm font-bold text-white">共情／敵情研析專題編修（事實與研析分列）</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-slate-400">專題主標題</span>
                  <input
                    value={plaData.topic_title}
                    onChange={(e) => setPlaData({ ...plaData, topic_title: e.target.value })}
                    className="w-full rounded bg-[#0d1729] border border-slate-700 px-2 py-1.5 text-white font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-slate-400">副標題</span>
                  <input
                    value={plaData.topic_subtitle}
                    onChange={(e) => setPlaData({ ...plaData, topic_subtitle: e.target.value })}
                    className="w-full rounded bg-[#0d1729] border border-slate-700 px-2 py-1.5 text-slate-200"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <div className="font-bold text-red-300">解放軍近期公開新聞（3 則）</div>
                {plaData.public_news.map((item, idx) => (
                  <div key={idx} className="grid grid-cols-1 gap-1 bg-[#0d182d] p-2 rounded-lg border border-slate-800">
                    <input
                      value={item.title}
                      onChange={(e) => {
                        const next = [...plaData.public_news];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setPlaData({ ...plaData, public_news: next });
                      }}
                      className="rounded bg-[#08101e] border border-slate-700 px-2 py-1 text-amber-200 font-bold"
                    />
                    <textarea
                      rows={2}
                      value={item.body}
                      onChange={(e) => {
                        const next = [...plaData.public_news];
                        next[idx] = { ...next[idx], body: e.target.value };
                        setPlaData({ ...plaData, public_news: next });
                      }}
                      className="rounded bg-[#08101e] border border-slate-700 px-2 py-1 text-slate-200"
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="font-bold text-sky-300">情報研析（與已確認事實分列）</div>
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
                    className="w-full rounded bg-[#0d1729] border border-slate-700 px-2.5 py-1.5 text-slate-100"
                  />
                ))}
              </div>
            </section>
          )}

          {/* D. 今日即時 RSS 候選新聞檢索池（點一下替換圖卡第 1/2/3 則） */}
          {activeCard !== 'weather' && (
            <section className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  今日即時公開新聞候選池（點按鈕直接替換上卡）
                </h3>
                {activeCard === 'intl_news' && (
                  <div className="inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5 text-[11px]">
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
                          candidateBucket === b ? 'bg-sky-500 text-slate-950' : 'text-slate-300'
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
                    className="rounded-lg bg-[#0d182d] border border-slate-800 p-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-slate-100 font-semibold leading-snug">{cand.title}</div>
                      <div className="text-[10px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>{cand.date_short || '近期'}</span>
                        <span>來源：{cand.source}</span>
                        {cand.url && (
                          <a
                            href={cand.url}
                            target="_blank"
                            rel="noreferrer"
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
                            className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500 hover:text-slate-950 text-sky-200 border border-sky-400/40 font-bold text-[10px] cursor-pointer transition"
                          >
                            放入#{slot + 1}
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
