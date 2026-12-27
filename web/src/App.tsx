import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Globe2, Radar } from 'lucide-react';
import type {
  BeachAssessment,
  DailySnapshot,
  ForecastDay,
  TimeRangeMode,
  VehicleFilter,
  ViewMode,
  WhatIfConfig
} from './types';
import { isDataStaleForTaipei0600, loadLatestAssessment, triggerRemoteRefresh } from './lib/dataLoader';
import { buildCopyableIntelBrief, computeInteractiveBeaches } from './lib/clientEngine';
import { exportDashboardToPng } from './lib/exportImage';
import { HeaderBar } from './components/HeaderBar';
import { Coastline3DMap, type Coastline3DMapHandle } from './components/Coastline3DMap';
import { AssessmentTable } from './components/AssessmentTable';
import { TypewriterIntelPanel } from './components/TypewriterIntelPanel';
import { ForecastHeatmap } from './components/ForecastHeatmap';
import { InteractiveControlsBar } from './components/InteractiveControlsBar';
import { RulesModal } from './components/RulesModal';
import { OsintDashboardView } from './osint/OsintDashboardView';

type PrimaryPerspective = 'osint' | 'amphibious';

function readInitialPerspective(): PrimaryPerspective {
  if (typeof window !== 'undefined' && window.location.hash === '#amphibious') {
    return 'amphibious';
  }
  return 'osint';
}

export default function App() {
  const [perspective, setPerspective] = useState<PrimaryPerspective>(readInitialPerspective);
  const [snapshot, setSnapshot] = useState<DailySnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [autoRefreshMsg, setAutoRefreshMsg] = useState<string | null>(null);

  // v2.0 互動狀態
  const [timeRange, setTimeRange] = useState<TimeRangeMode>('today');
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>('interactive');
  const [selectedBeachId, setSelectedBeachId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // 載具濾鏡 + 24小時動態時間軸 + What-If 推演
  const [vehicleFilter, setVehicleFilter] = useState<VehicleFilter>('all');
  const [activeSlotIndex, setActiveSlotIndex] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [whatIfOpen, setWhatIfOpen] = useState(false);
  const [whatIf, setWhatIf] = useState<WhatIfConfig>({
    enabled: false,
    windSpeedMs: 8.0,
    waveHeightM: 1.2,
    windDirDeg: 45,
    hasLightning: false
  });

  const [isExporting, setIsExporting] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const dashboardRef = useRef<HTMLDivElement | null>(null);
  const mapHandleRef = useRef<Coastline3DMapHandle | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadLatestAssessment()
      .then(async (data) => {
        if (cancelled) return;
        setSnapshot(data);

        if (isDataStaleForTaipei0600(data.generated_at)) {
          setAutoRefreshMsg('偵測到資料早於今日 06:00，正在自動連線中央氣象署抓取最新數據...');
          const res = await triggerRemoteRefresh(false);
          if (cancelled) return;
          if (res.ok) {
            const fresh = await loadLatestAssessment();
            if (!cancelled) {
              setSnapshot(fresh);
              setAutoRefreshMsg(res.updated ? '✅ 已自動連線中央氣象署更新為今日最新資料！' : null);
              if (res.updated) setTimeout(() => setAutoRefreshMsg(null), 5000);
            }
          } else {
            setAutoRefreshMsg(null);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : '資料載入失敗');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // 24 小時時間軸自動播放
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setActiveSlotIndex((prev) => (prev === null ? 0 : (prev + 1) % 8));
    }, 1100);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  // 整理可用未來預報日清單（保底至少含今日 1 天）
  const forecastDays: ForecastDay[] = useMemo(() => {
    if (!snapshot) return [];
    if (snapshot.forecast_days && snapshot.forecast_days.length > 0) {
      return snapshot.forecast_days;
    }
    return [
      {
        date: snapshot.assessment_date,
        day_offset: 0,
        weekday: '',
        label: `今日 (${snapshot.assessment_date})`,
        summary_counts: snapshot.summary_counts,
        overall_summary: snapshot.overall_summary,
        beaches: snapshot.beaches
      }
    ];
  }, [snapshot]);

  const visibleForecastDays = useMemo(() => {
    if (timeRange === '7d') return forecastDays.slice(0, 7);
    return forecastDays.slice(0, 1);
  }, [forecastDays, timeRange]);

  const activeDay = forecastDays[selectedDayIndex] || forecastDays[0];

  // 即時套用「載具濾鏡 + 24h 時間滑桿 + What-If 推演」
  const interactiveBeaches = useMemo(() => {
    if (!activeDay || !snapshot) return [];
    return computeInteractiveBeaches(
      activeDay.beaches,
      vehicleFilter,
      activeSlotIndex,
      whatIf,
      snapshot.vehicles_catalog,
      snapshot.beaches_meta
    );
  }, [activeDay, snapshot, vehicleFilter, activeSlotIndex, whatIf]);

  const activeCounts = useMemo(
    () => ({
      blue: interactiveBeaches.filter((b) => b.overall_status === 'blue').length,
      yellow: interactiveBeaches.filter((b) => b.overall_status === 'yellow').length,
      red: interactiveBeaches.filter((b) => b.overall_status === 'red').length
    }),
    [interactiveBeaches]
  );

  const selectedBeach = useMemo(
    () => interactiveBeaches.find((b) => b.beach_id === selectedBeachId) || null,
    [interactiveBeaches, selectedBeachId]
  );

  // 取目前選取海灘（或永安中段代表站）的滿乾潮點顯示在 24h 時間滑桿上
  const referenceTides = useMemo(() => {
    const refBeach = selectedBeach || interactiveBeaches[5] || interactiveBeaches[0];
    return refBeach?.tide_schedule || [];
  }, [selectedBeach, interactiveBeaches]);

  const handleChangeTimeRange = useCallback(
    (mode: TimeRangeMode) => {
      setTimeRange(mode);
      if (mode === 'today') {
        setSelectedDayIndex(0);
      } else if (mode === '7d' && !selectedBeachId && interactiveBeaches.length > 0) {
        // 進入未來 7 日時預設帶出第 1 段海灘，右側立即呈現互動情報面板
        setSelectedBeachId(interactiveBeaches[0].beach_id);
      }
    },
    [selectedBeachId, interactiveBeaches]
  );

  const handleSelectBeachFromMap = useCallback((beachId: string) => {
    setSelectedBeachId(beachId);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(beachId);
      return next;
    });
  }, []);

  const handleStepBeach = useCallback(
    (delta: -1 | 1) => {
      if (interactiveBeaches.length === 0) return;
      const curIdx = interactiveBeaches.findIndex((b) => b.beach_id === selectedBeachId);
      const nextIdx =
        curIdx === -1
          ? 0
          : (curIdx + delta + interactiveBeaches.length) % interactiveBeaches.length;
      setSelectedBeachId(interactiveBeaches[nextIdx].beach_id);
    },
    [interactiveBeaches, selectedBeachId]
  );

  const handleToggleExpand = useCallback((beachId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(beachId)) next.delete(beachId);
      else next.add(beachId);
      return next;
    });
  }, []);

  const handleSelectBeachFromTable = useCallback((beach: BeachAssessment) => {
    setSelectedBeachId(beach.beach_id);
    mapHandleRef.current?.flyToBeach(beach);
  }, []);

  const handleChangePerspective = useCallback((next: PrimaryPerspective) => {
    setPerspective(next);
    if (typeof window !== 'undefined') {
      const targetHash = next === 'osint' ? '#osint' : '#amphibious';
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', targetHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleJumpToBeach3D = useCallback((beachId: string) => {
    setPerspective('amphibious');
    setViewMode('interactive');
    setTimeRange('today');
    setSelectedDayIndex(0);
    setSelectedBeachId(beachId);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(beachId);
      return next;
    });
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', '#amphibious');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleCopyBrief = useCallback(async () => {
    if (!activeDay) return;
    const text = buildCopyableIntelBrief(
      activeDay.label,
      interactiveBeaches,
      selectedBeach,
      vehicleFilter,
      whatIf
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      alert('無法存取剪貼簿，請手動複製。');
    }
  }, [activeDay, interactiveBeaches, selectedBeach, vehicleFilter, whatIf]);

  const handleExportPng = useCallback(async () => {
    if (!dashboardRef.current || !snapshot || !activeDay) return;
    setIsExporting(true);
    try {
      const filename = `登陸天候評估_${activeDay.date}_竹圍至紅毛港.png`;
      await exportDashboardToPng(dashboardRef.current, filename, () =>
        mapHandleRef.current?.captureCanvas() ?? null
      );
    } catch (err) {
      alert(`圖片匯出失敗：${err instanceof Error ? err.message : '未知錯誤'}`);
    } finally {
      setIsExporting(false);
    }
  }, [snapshot, activeDay]);

  const topCommandBar = (
    <div
      className="sticky top-0 z-40 border-b border-sky-500/30 bg-[#050a14]/95 backdrop-blur-md no-print"
      data-export-ignore="true"
    >
      <div className="max-w-[1680px] mx-auto px-3 sm:px-4 py-1.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-black tracking-wider text-sky-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            TAIWAN OSINT × AMPHIBIOUS WAR ROOM
          </span>
          <span className="hidden md:inline text-slate-500">|</span>
          <span className="hidden md:inline text-slate-400">
            公開資料分析・每日 06:00 自動同步
          </span>
        </div>

        <div className="inline-flex items-center rounded-lg bg-[#0d1729] p-0.5 border border-slate-700/90">
          <button
            type="button"
            onClick={() => handleChangePerspective('osint')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
              perspective === 'osint'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            全區 OSINT 研判
          </button>
          <button
            type="button"
            onClick={() => handleChangePerspective('amphibious')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
              perspective === 'amphibious'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            桃竹 3D 兩棲精算
          </button>
        </div>
      </div>
    </div>
  );

  if (perspective === 'osint') {
    return (
      <div className="min-h-screen flex flex-col w-full max-w-full overflow-x-clip bg-[#060b14]">
        {topCommandBar}
        <OsintDashboardView onJumpToBeach3D={handleJumpToBeach3D} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col bg-[#060b14]">
        {topCommandBar}
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md rounded-xl border border-red-500/40 bg-red-950/30 p-6 text-center">
            <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
            <h2 className="text-xl font-bold text-white">無法載入評估資料</h2>
            <p className="text-sm text-slate-300 mt-2">{error}</p>
          </div>
        </div>
      </div>
    );
  }

  if (!snapshot || !activeDay) {
    return (
      <div className="min-h-screen flex flex-col bg-[#060b14]">
        {topCommandBar}
        <div className="flex-1 flex items-center justify-center text-sky-300 text-lg font-medium">
          正在載入海岸氣象戰情資料...
        </div>
      </div>
    );
  }

  const isSplitInteractive = viewMode === 'interactive' && selectedBeach !== null;

  return (
    <div className="min-h-screen flex flex-col w-full max-w-full overflow-x-clip">
      {topCommandBar}
      <div ref={dashboardRef} className="flex-1 bg-[#060b14] w-full max-w-full overflow-x-clip">
        <HeaderBar
          snapshot={snapshot}
          activeDateLabel={activeDay.label}
          counts={activeCounts}
          timeRange={timeRange}
          viewMode={viewMode}
          isExporting={isExporting}
          copied={copied}
          onChangeTimeRange={handleChangeTimeRange}
          onChangeViewMode={setViewMode}
          onCopyBrief={handleCopyBrief}
          onExportPng={handleExportPng}
          onOpenRules={() => setRulesOpen(true)}
        />

        <main className="max-w-[1680px] mx-auto px-3 sm:px-4 py-2.5 space-y-2.5">
          {autoRefreshMsg && (
            <div
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2 text-xs sm:text-sm font-medium text-emerald-200"
              data-export-ignore="true"
            >
              {autoRefreshMsg}
            </div>
          )}

          {/* 互動控制列：載具濾鏡 + 24小時時間軸（含滿/乾潮點）+ What-If 氣象推演 */}
          <InteractiveControlsBar
            vehicleFilter={vehicleFilter}
            onChangeVehicleFilter={setVehicleFilter}
            activeSlotIndex={activeSlotIndex}
            onChangeSlotIndex={(idx) => {
              setIsPlaying(false);
              setActiveSlotIndex(idx);
            }}
            isPlaying={isPlaying}
            onTogglePlay={() => setIsPlaying((p) => !p)}
            referenceTides={referenceTides}
            whatIf={whatIf}
            whatIfOpen={whatIfOpen}
            onToggleWhatIfOpen={() => setWhatIfOpen((o) => !o)}
            onChangeWhatIf={setWhatIf}
          />

          {/* 主態勢區域：
              - 未來 7 日＋互動模式：16:9 左右聯動（左 5/12 緊湊 7 日矩陣 ＋ 右 7/12 即時打字機情報／2D 地圖）
              - 今日＋互動模式未選海灘：滿版 2D 海岸線地圖
              - 今日＋互動模式選海灘後：左 1/3 地圖 ＋ 右 2/3 打字機情報終端
              - 總表模式：2D 地圖 ＋ 完整 8 段總表 */}
          {viewMode === 'interactive' && timeRange === '7d' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-stretch">
              <div className="lg:col-span-5">
                <ForecastHeatmap
                  days={visibleForecastDays}
                  selectedDayIndex={selectedDayIndex}
                  selectedBeachId={selectedBeachId}
                  compact
                  onSelectDay={(idx) => setSelectedDayIndex(idx)}
                  onSelectCell={(dayIdx, beachId) => {
                    setSelectedDayIndex(dayIdx);
                    setSelectedBeachId(beachId);
                  }}
                />
              </div>

              <div className="lg:col-span-7">
                {selectedBeach ? (
                  <TypewriterIntelPanel
                    beach={selectedBeach}
                    dayLabel={activeDay.label}
                    activeSlotIndex={activeSlotIndex}
                    totalBeaches={interactiveBeaches.length}
                    onClose={() => setSelectedBeachId(null)}
                    onStepBeach={handleStepBeach}
                    onCopyBrief={handleCopyBrief}
                    copied={copied}
                  />
                ) : (
                  <Coastline3DMap
                    ref={mapHandleRef}
                    geojson={snapshot.geojson}
                    beaches={interactiveBeaches}
                    selectedBeachId={selectedBeachId}
                    compact
                    showClickHint
                    onSelectBeach={handleSelectBeachFromMap}
                  />
                )}
              </div>
            </div>
          ) : viewMode === 'interactive' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
              <div
                className={`transition-all duration-300 ${
                  isSplitInteractive ? 'lg:col-span-4' : 'lg:col-span-12'
                }`}
              >
                <Coastline3DMap
                  ref={mapHandleRef}
                  geojson={snapshot.geojson}
                  beaches={interactiveBeaches}
                  selectedBeachId={selectedBeachId}
                  compact={isSplitInteractive}
                  showClickHint={!isSplitInteractive}
                  onSelectBeach={handleSelectBeachFromMap}
                />
              </div>

              {isSplitInteractive && selectedBeach && (
                <div className="lg:col-span-8">
                  <TypewriterIntelPanel
                    beach={selectedBeach}
                    dayLabel={activeDay.label}
                    activeSlotIndex={activeSlotIndex}
                    totalBeaches={interactiveBeaches.length}
                    onClose={() => setSelectedBeachId(null)}
                    onStepBeach={handleStepBeach}
                    onCopyBrief={handleCopyBrief}
                    copied={copied}
                  />
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {timeRange === '7d' && (
                <ForecastHeatmap
                  days={visibleForecastDays}
                  selectedDayIndex={selectedDayIndex}
                  selectedBeachId={selectedBeachId}
                  onSelectDay={(idx) => setSelectedDayIndex(idx)}
                  onSelectCell={(dayIdx, beachId) => {
                    setSelectedDayIndex(dayIdx);
                    setSelectedBeachId(beachId);
                  }}
                />
              )}
              <Coastline3DMap
                ref={mapHandleRef}
                geojson={snapshot.geojson}
                beaches={interactiveBeaches}
                selectedBeachId={selectedBeachId}
                onSelectBeach={handleSelectBeachFromMap}
              />
              <AssessmentTable
                beaches={interactiveBeaches}
                selectedBeachId={selectedBeachId}
                expandedIds={expandedIds}
                onToggleExpand={handleToggleExpand}
                onSelectBeach={handleSelectBeachFromTable}
              />
            </div>
          )}

          <footer className="pt-2 pb-5 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <div>資料來源：中央氣象署開放資料平台（今日實測＋未來 7 日預報與潮汐）</div>
            <div className="font-mono-num">更新：{snapshot.generated_display}</div>
          </footer>
        </main>
      </div>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
