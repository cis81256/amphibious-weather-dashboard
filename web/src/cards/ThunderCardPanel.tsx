import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, ImagePlus, RotateCcw, Share2, Trash2 } from 'lucide-react';
import {
  createThunderPreview,
  type CardOptions,
  type Rendered
} from '../vendor/thunder-card/card-preview.mjs';
import type { DailyCardsSnapshot, HukouWeatherCardData } from './types';
import {
  toWeatherCard,
  type ThunderCardEditorialOverrides,
  type ThunderCardMapAttachment
} from './thunderCardAdapter';

export type WeatherCardTheme = NonNullable<CardOptions['theme']>;

export const CARD_THEMES: ReadonlyArray<{
  key: WeatherCardTheme;
  label: string;
  activeClass: string;
}> = [
  { key: 'navy', label: '深藍', activeClass: 'bg-[#081F33] text-[#FFD05C] border-[#FFD05C]' },
  { key: 'paper', label: '白底', activeClass: 'bg-white text-[#08243B] border-[#08243B]' },
  { key: 'field', label: '陸軍野戰', activeClass: 'bg-[#283623] text-[#F0D57A] border-[#F0D57A]' },
  { key: 'coast', label: '海岸晨光', activeClass: 'bg-[#F4EFE6] text-[#174A6B] border-[#174A6B]' },
  { key: 'press', label: '氣象公報', activeClass: 'bg-[#FBF8F1] text-[#8B2323] border-[#8B2323]' },
  { key: 'night', label: '夜間儀表', activeClass: 'bg-[#0B1026] text-[#56DEC8] border-[#56DEC8]' }
];

const THEME_STORAGE_KEY = 'xunlei_weather_card_theme';

function isCardTheme(value: unknown): value is WeatherCardTheme {
  return typeof value === 'string' && CARD_THEMES.some((item) => item.key === value);
}

function readSavedTheme(): WeatherCardTheme {
  if (typeof window === 'undefined') return 'navy';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isCardTheme(saved) ? saved : 'navy';
  } catch {
    return 'navy';
  }
}

interface ThunderCardPanelProps {
  snapshot: DailyCardsSnapshot | null;
  weatherData: HukouWeatherCardData | null;
  loading?: boolean;
  loadError?: string | null;
  footerText: string;
  showFooter: boolean;
  resetSignal?: number;
  onOverridesChange?: (overrides: ThunderCardEditorialOverrides) => void;
}

type PreviewInstance = ReturnType<typeof createThunderPreview>;

export const ThunderCardPanel: React.FC<ThunderCardPanelProps> = ({
  snapshot,
  weatherData,
  loading = false,
  loadError = null,
  footerText,
  showFooter,
  resetSignal = 0,
  onOverridesChange
}) => {
  // 預設深藍完整版、1 倍；若使用者曾選擇過合法風格則保留偏好
  const [theme, setTheme] = useState<WeatherCardTheme>(readSavedTheme);
  const [layout, setLayout] = useState<'full' | 'brief'>('full');
  const [scale, setScale] = useState<1 | 2>(1);
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(0);

  // 科長手動覆寫狀態（切換日期或地點時自動清空；切換風格或速覽版時完整保留）
  const [hasManualNotes, setHasManualNotes] = useState(false);
  const [notesText, setNotesText] = useState('');
  const [hasManualTakeaway, setHasManualTakeaway] = useState(false);
  const [takeawayText, setTakeawayText] = useState('');

  // 補充圖資（最多 4 張，支援本機上傳或公開圖片 URL，失敗時明確顯示原因不略過）
  const [maps, setMaps] = useState<ThunderCardMapAttachment[]>([]);
  const [mapUrlInput, setMapUrlInput] = useState('');
  const [mapLabelInput, setMapLabelInput] = useState('');
  const [mapSourceInput, setMapSourceInput] = useState('');

  const [lastRendered, setLastRendered] = useState<Rendered | null>(null);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [retrySeq, setRetrySeq] = useState(0);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const linkRef = useRef<HTMLAnchorElement | null>(null);
  const statusRef = useRef<HTMLParagraphElement | null>(null);
  const previewRef = useRef<PreviewInstance | null>(null);
  const uploadedBlobUrlsRef = useRef<string[]>([]);

  const trendDays = useMemo(() => weatherData?.trend_6d ?? [], [weatherData]);
  const locationKey = weatherData?.location ?? '';

  // 同步目前選取日期與科長手動研判／提醒給外層（供一鍵生成 AI 提示詞同步帶入）
  useEffect(() => {
    onOverridesChange?.({
      selectedDayIndex,
      notes: hasManualNotes ? notesText.split(/\r?\n/) : undefined,
      takeaway: hasManualTakeaway ? takeawayText : undefined,
      maps
    });
  }, [onOverridesChange, selectedDayIndex, hasManualNotes, notesText, hasManualTakeaway, takeawayText, maps]);

  // 持久化合法風格選擇，不影響資料或表單
  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // 略過無痕／受限環境儲存錯誤
    }
  }, [theme]);

  // 頂欄「恢復自動內容」觸發時：只恢復文字與附圖為自動抓取結果，不重設已選風格
  const prevResetSignalRef = useRef(resetSignal);
  useEffect(() => {
    if (resetSignal !== prevResetSignalRef.current) {
      prevResetSignalRef.current = resetSignal;
      setHasManualNotes(false);
      setHasManualTakeaway(false);
      setSelectedDayIndex(0);
      if (weatherData) {
        setNotesText((weatherData.analysis_points || []).join('\n'));
        setTakeawayText(weatherData.headline_tip || '');
      } else {
        setNotesText('');
        setTakeawayText('');
      }
      setMaps([]);
    }
  }, [resetSignal, weatherData]);

  // 當日期或地點變更時，重置上一天的手動研判與一句提醒，避免混入前一日內容
  const prevContextRef = useRef<string>('');
  useEffect(() => {
    const nextContext = `${selectedDayIndex}|${locationKey}`;
    if (prevContextRef.current && prevContextRef.current !== nextContext) {
      setHasManualNotes(false);
      setHasManualTakeaway(false);
      setNotesText('');
      setTakeawayText('');
    }
    prevContextRef.current = nextContext;
  }, [selectedDayIndex, locationKey]);

  // 初次載入今日資料且尚未手動編輯時，將原站預設文字同步至輸入框方便科長直接編修
  useEffect(() => {
    if (!weatherData) return;
    if (selectedDayIndex === 0) {
      if (!hasManualNotes) {
        setNotesText((weatherData.analysis_points || []).join('\n'));
      }
      if (!hasManualTakeaway) {
        setTakeawayText(weatherData.headline_tip || '');
      }
    }
  }, [weatherData, selectedDayIndex, hasManualNotes, hasManualTakeaway]);

  // 建立並管理單一 createThunderPreview 實例（卸載時徹底銷毀並釋放 Blob URL）
  useEffect(() => {
    if (!imgRef.current || !linkRef.current || !statusRef.current) return;
    const instance = createThunderPreview({
      image: imgRef.current,
      link: linkRef.current,
      status: statusRef.current
    });
    previewRef.current = instance;
    return () => {
      instance.destroy();
      previewRef.current = null;
    };
  }, []);

  // 卸載時釋放所有本機上傳圖資建立的 ObjectURL
  useEffect(() => {
    return () => {
      uploadedBlobUrlsRef.current.forEach((u) => URL.revokeObjectURL(u));
      uploadedBlobUrlsRef.current = [];
    };
  }, []);

  // 任何資料、風格、選項、編輯內容或附圖變更時重繪；不重抓 API，切換中與出錯停用舊圖下載
  useEffect(() => {
    const preview = previewRef.current;
    if (!preview) return;

    if (loading) {
      setLastRendered(null);
      setRenderError(null);
      preview.reset('更新氣象資料中…');
      return;
    }

    if (loadError) {
      setLastRendered(null);
      setRenderError(loadError);
      preview.reset(`資料讀取失敗：${loadError}`);
      return;
    }

    if (!snapshot || !weatherData) {
      setLastRendered(null);
      preview.reset('等待氣象資料…');
      return;
    }

    setLastRendered(null);
    setRenderError(null);
    preview.reset('圖卡重繪中…');

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled || !previewRef.current) return;
      const options: CardOptions = { theme, layout, scale };
      try {
        const rendered = await previewRef.current.update(() => {
          return toWeatherCard(
            {
              generated_at: snapshot.generated_at,
              default_footer: snapshot.default_footer,
              hukou_weather: weatherData
            },
            {
              selectedDayIndex,
              notes: hasManualNotes ? notesText.split(/\r?\n/) : undefined,
              takeaway: hasManualTakeaway ? takeawayText : undefined,
              signature: showFooter ? footerText : '',
              maps
            }
          );
        }, options);
        if (!cancelled && rendered) {
          setLastRendered(rendered);
          setRenderError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setLastRendered(null);
          setRenderError(err instanceof Error ? err.message : '圖卡產製失敗，請檢查欄位或附圖。');
        }
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    loading,
    loadError,
    snapshot,
    weatherData,
    theme,
    layout,
    scale,
    selectedDayIndex,
    hasManualNotes,
    notesText,
    hasManualTakeaway,
    takeawayText,
    footerText,
    showFooter,
    maps,
    retrySeq
  ]);

  const handleUploadLocalMap = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || maps.length >= 4) return;
    const url = URL.createObjectURL(file);
    uploadedBlobUrlsRef.current.push(url);
    setMaps((prev) => [
      ...prev.slice(0, 3),
      {
        src: url,
        label: mapLabelInput.trim() || file.name.replace(/\.[^.]+$/, ''),
        source: mapSourceInput.trim() || '本機提供圖資'
      }
    ]);
    setMapLabelInput('');
    setMapSourceInput('');
  };

  const handleAddUrlMap = () => {
    const src = mapUrlInput.trim();
    if (!src || maps.length >= 4) return;
    setMaps((prev) => [
      ...prev.slice(0, 3),
      {
        src,
        label: mapLabelInput.trim() || '補充氣象圖資',
        source: mapSourceInput.trim() || ''
      }
    ]);
    setMapUrlInput('');
    setMapLabelInput('');
    setMapSourceInput('');
  };

  const handleRemoveMap = (idx: number) => {
    setMaps((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleResetEditorial = () => {
    setHasManualNotes(false);
    setHasManualTakeaway(false);
    if (selectedDayIndex === 0 && weatherData) {
      setNotesText((weatherData.analysis_points || []).join('\n'));
      setTakeawayText(weatherData.headline_tip || '');
    } else {
      setNotesText('');
      setTakeawayText('');
    }
    setMaps([]);
  };

  const handleNativeShare = async () => {
    if (!lastRendered) return;
    try {
      const file = new File([lastRendered.blob], lastRendered.filename, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: lastRendered.filename });
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
    }
  };

  const canShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    lastRendered !== null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start w-full max-w-full min-w-0">
      {/* 左側：迅雷氣象圖卡 1.1.0 Canvas 預覽與單次下載（預覽圖與下載連結共用同一份 PNG Blob） */}
      <section className="xl:col-span-7 min-w-0 w-full max-w-full app-widget rounded-xl bg-[#0A1628]/90 border border-[#2A4B7C] p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-white">
              迅雷每日天氣資訊圖卡（六款風格・Canvas 1.1.0）
            </h2>
            <p
              ref={statusRef}
              id="tc-state"
              role="status"
              aria-live="polite"
              className="font-mono-num text-xs text-[#FFC72C] mt-0.5"
            >
              等待氣象資料…
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canShareFiles && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#162A4A] hover:bg-[#1f3b68] text-white border border-[#2A4B7C] font-bold text-xs cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                分享至 LINE
              </button>
            )}
            <a
              ref={linkRef}
              id="tc-png"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FFC72C] hover:bg-amber-300 text-[#0A1628] font-black text-xs sm:text-sm transition"
            >
              <Download className="w-4 h-4" />
              下載 PNG 圖卡
            </a>
          </div>
        </div>

        {/* 六款風格選單（手機 3×2 可換行，只重繪不重抓 API、不清除手動研判） */}
        <div className="space-y-2 pt-2 border-t border-[#2A4B7C]/70 text-xs">
          <div className="card-themes" role="group" aria-label="圖卡風格選擇">
            {CARD_THEMES.map((item) => {
              const selected = theme === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setTheme(item.key)}
                  className={`px-2 py-1.5 rounded-lg border font-bold text-xs transition cursor-pointer ${
                    selected
                      ? item.activeClass
                      : 'bg-[#081221] text-slate-300 border-[#2A4B7C] hover:text-white hover:bg-[#162A4A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* 版型／倍率／報表日期 */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#2A4B7C] bg-[#081221] p-0.5" role="group" aria-label="圖卡版型">
              <button
                type="button"
                aria-pressed={layout === 'full'}
                onClick={() => setLayout('full')}
                className={`px-2.5 py-1.5 rounded font-bold cursor-pointer ${
                  layout === 'full' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                完整版 (9:16)
              </button>
              <button
                type="button"
                aria-pressed={layout === 'brief'}
                onClick={() => setLayout('brief')}
                className={`px-2.5 py-1.5 rounded font-bold cursor-pointer ${
                  layout === 'brief' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                速覽版 (4:5)
              </button>
            </div>

            <div className="inline-flex rounded-lg border border-[#2A4B7C] bg-[#081221] p-0.5" role="group" aria-label="輸出倍率">
              <button
                type="button"
                aria-pressed={scale === 1}
                onClick={() => setScale(1)}
                className={`px-2.5 py-1.5 rounded font-bold cursor-pointer ${
                  scale === 1 ? 'bg-[#FFC72C] text-[#0A1628]' : 'text-slate-300 hover:text-white'
                }`}
              >
                1 倍
              </button>
              <button
                type="button"
                aria-pressed={scale === 2}
                onClick={() => setScale(2)}
                className={`px-2.5 py-1.5 rounded font-bold cursor-pointer ${
                  scale === 2 ? 'bg-[#FFC72C] text-[#0A1628]' : 'text-slate-300 hover:text-white'
                }`}
              >
                2 倍
              </button>
            </div>

            {trendDays.length > 1 && (
              <label className="inline-flex items-center gap-1.5 bg-[#081221] border border-[#2A4B7C] rounded-lg px-2.5 py-1.5 text-slate-300">
                <span>報表日期：</span>
                <select
                  aria-label="選擇報表日期"
                  value={selectedDayIndex}
                  onChange={(e) => setSelectedDayIndex(Number(e.target.value))}
                  className="bg-transparent text-white font-mono-num font-bold focus:outline-none cursor-pointer"
                >
                  {trendDays.map((d, idx) => (
                    <option key={d.date} value={idx} className="bg-[#0A1628] text-white">
                      {d.date} ({d.weekday}){idx === 0 ? ' 今日' : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </div>

        {renderError && (
          <div className="rounded-lg border border-red-500/60 bg-red-950/50 px-3 py-2 text-xs text-red-100 flex flex-wrap items-center justify-between gap-2">
            <span>⚠️ {renderError}</span>
            <button
              type="button"
              onClick={() => setRetrySeq((n) => n + 1)}
              className="px-2.5 py-1 rounded bg-red-500/30 hover:bg-red-500/50 border border-red-400/60 font-bold cursor-pointer"
            >
              重新產製
            </button>
          </div>
        )}

        {/* 實體 PNG 預覽圖（手機寬度 100% 不溢出，iPhone 可直接長按儲存相簿） */}
        <div className="w-full max-w-full min-w-0 rounded-xl bg-[#081221] border border-[#2A4B7C]/80 p-2 sm:p-3 flex flex-col items-center overflow-hidden">
          <img
            ref={imgRef}
            id="tc-image"
            alt="每日氣象圖卡"
            className="w-full max-w-full sm:max-w-[540px] h-auto rounded-lg shadow-lg"
          />
          {!lastRendered && !renderError && (
            <div className="py-16 text-xs text-slate-400">正在使用 Canvas 1.1.0 引擎繪製氣象圖卡…</div>
          )}
          {lastRendered && (
            <div className="mt-2 text-[11px] text-slate-400 text-center break-all w-full">
              檔名：<span className="font-mono-num text-slate-200">{lastRendered.filename}</span>（手機可直接長按上方圖片存相簿，或點「下載 PNG 圖卡」一次下載）
            </div>
          )}
        </div>
      </section>

      {/* 右側：科長手動覆寫研判、一句提醒與補充圖資 */}
      <div className="xl:col-span-5 space-y-3.5 min-w-0 w-full max-w-full">
        <section className="app-widget rounded-xl bg-[#0A1628]/90 border border-[#2A4B7C] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">科長手動編修（研判與一句提醒）</h3>
            <button
              type="button"
              onClick={handleResetEditorial}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#2A4B7C] bg-[#081221] hover:bg-[#162A4A] text-slate-200 font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              恢復自動摘要
            </button>
          </div>

          <label className="block space-y-1">
            <span className="text-slate-300 font-bold">一句提醒（黃底重點條，留空由引擎自動摘要）</span>
            <input
              type="text"
              value={takeawayText}
              onChange={(e) => {
                setHasManualTakeaway(true);
                setTakeawayText(e.target.value);
              }}
              placeholder="例如：早晚注意保暖，戶外訓練備妥雨具"
              className="w-full rounded bg-[#081221] border border-[#FFC72C]/60 px-2.5 py-2 text-[#FFC72C] font-bold"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-300 font-bold">綜合分析與判斷（每行一條，留空自動摘要）</span>
              {layout === 'brief' && (
                <span className="text-[11px] text-amber-300 shrink-0">速覽版省略此區，切回完整版保留</span>
              )}
            </div>
            <textarea
              rows={4}
              value={notesText}
              onChange={(e) => {
                setHasManualNotes(true);
                setNotesText(e.target.value);
              }}
              placeholder="每行輸入一條研判重點；留空則由引擎自動依北部 6 日數據摘要。"
              className="w-full rounded bg-[#081221] border border-[#2A4B7C] px-2.5 py-2 text-slate-100 leading-relaxed"
            />
          </label>

          {selectedDayIndex > 0 && (
            <div className="rounded-lg bg-[#081221] border border-[#2A4B7C]/80 p-2.5 text-[11px] text-slate-300 leading-relaxed">
              <strong>非當日預報說明：</strong>目前網站僅擷取今日之體感溫度、濕度、風力、中暑係數與桃園觀音高潮時間，切換至其他預報日時上述缺項會誠實以「—／資料不足」呈現，絕不捏造或沿用今日數值。
            </div>
          )}
        </section>

        {/* 補充氣象圖資（最多 4 張，完整版顯示） */}
        <section className="app-widget rounded-xl bg-[#0A1628]/90 border border-[#2A4B7C] p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white">補充氣象圖資（最多 4 張，完整版顯示）</h3>
            <span className="font-mono-num text-[11px] text-slate-400">{maps.length} / 4</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={mapLabelInput}
              onChange={(e) => setMapLabelInput(e.target.value)}
              placeholder="圖資說明（如：降雨趨勢圖）"
              className="w-full min-w-0 rounded bg-[#081221] border border-[#2A4B7C] px-2 py-1.5 text-slate-100"
            />
            <input
              type="text"
              value={mapSourceInput}
              onChange={(e) => setMapSourceInput(e.target.value)}
              placeholder="圖源標註（如：中央氣象署）"
              className="w-full min-w-0 rounded bg-[#081221] border border-[#2A4B7C] px-2 py-1.5 text-slate-100"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <label
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A4B7C] bg-[#162A4A] hover:bg-[#1e3a66] text-white font-bold cursor-pointer shrink-0 ${
                maps.length >= 4 ? 'opacity-50 pointer-events-none' : ''
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5 text-[#FFC72C]" />
              本機上傳圖資
              <input type="file" accept="image/*" onChange={handleUploadLocalMap} className="hidden" />
            </label>

            <div className="flex-1 min-w-0 flex gap-1.5">
              <input
                type="url"
                value={mapUrlInput}
                onChange={(e) => setMapUrlInput(e.target.value)}
                placeholder="或貼上支援 CORS 之圖片網址"
                className="flex-1 min-w-0 rounded bg-[#081221] border border-[#2A4B7C] px-2 py-1.5 text-slate-100"
              />
              <button
                type="button"
                onClick={handleAddUrlMap}
                disabled={!mapUrlInput.trim() || maps.length >= 4}
                className="px-2.5 py-1.5 rounded bg-[#162A4A] hover:bg-[#FFC72C] hover:text-[#0A1628] disabled:opacity-45 border border-[#2A4B7C] font-bold cursor-pointer shrink-0"
              >
                加入
              </button>
            </div>
          </div>

          {maps.length > 0 && (
            <div className="space-y-1.5">
              {maps.map((m, idx) => (
                <div
                  key={`${m.src}-${idx}`}
                  className="flex items-center justify-between gap-2 rounded bg-[#081221] border border-[#2A4B7C]/80 px-2.5 py-1.5"
                >
                  <div className="min-w-0">
                    <div className="text-slate-100 font-bold truncate">{m.label || '補充圖資'}</div>
                    <div className="text-[10px] text-slate-400 truncate">{m.source || m.src}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveMap(idx)}
                    className="p-1 rounded text-red-300 hover:bg-red-950/60 cursor-pointer shrink-0"
                    aria-label="移除此圖資"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <p className="text-[11px] text-slate-400 leading-relaxed">
            若外部圖片網址拒絕跨域（CORS）或無法載入，引擎會明確顯示錯誤並停用下載，請移除失敗連結或改用「本機上傳圖資」。
          </p>
        </section>
      </div>
    </div>
  );
};
