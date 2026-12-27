import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  Globe2,
  MapPin,
  Monitor,
  Radar,
  Smartphone
} from 'lucide-react';
import type {
  BeachAssessment,
  CoastZoneFilter,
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
import { OsintDashboardView, type MobileOsintTab } from './osint/OsintDashboardView';

type PrimaryPerspective = 'osint' | 'amphibious';
type MobileAppTab = MobileOsintTab | 'coast21';

const COAST_ZONES: Array<{ id: CoastZoneFilter; label: string }> = [
  { id: 'all', label: '全區 (21)' },
  { id: 'hsinchu', label: '新竹鹽港溪 (3)' },
  { id: 'taoyuan', label: '桃園海岸 (7)' },
  { id: 'north_coast', label: '林口／北海岸 (5)' },
  { id: 'keelung_ne', label: '基隆／東北角 (2)' },
  { id: 'yilan', label: '宜蘭／東澳南溪 (4)' }
];

function inferBeachZone(beach: BeachAssessment): Exclude<CoastZoneFilter, 'all'> {
  if (beach.zone) return beach.zone;
  if (beach.county.includes('新竹')) return 'hsinchu';
  if (beach.county.includes('宜蘭')) return 'yilan';
  if (beach.county.includes('基隆') || beach.beach_id.includes('gongliao')) return 'keelung_ne';
  if (beach.county.includes('新北') || beach.beach_id.includes('haihu')) return 'north_coast';
  return 'taoyuan';
}

function readInitialPerspective(): PrimaryPerspective {
  if (typeof window !== 'undefined' && window.location.hash === '#amphibious') {
    return 'amphibious';
  }
  return 'osint';
}

export default function App() {
  const [perspective, setPerspective] = useState<PrimaryPerspective>(readInitialPerspective);
  const [mobileOsintTab, setMobileOsintTab] = useState<MobileOsintTab>('overview');
  const [zoneFilter, setZoneFilter] = useState<CoastZoneFilter>('all');
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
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

  // 監聽瀏覽器視窗寬度，自動切換手機版／電腦版狀態
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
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

  // 即時套用「載具濾鏡 + 24h 時間滑桿 + What-If 推演 + 5 大海岸分區」
  const allInteractiveBeaches = useMemo(() => {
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

  const interactiveBeaches = useMemo(() => {
    if (zoneFilter === 'all') return allInteractiveBeaches;
    return allInteractiveBeaches.filter((b) => inferBeachZone(b) === zoneFilter);
  }, [allInteractiveBeaches, zoneFilter]);

  const filteredForecastDays = useMemo(() => {
    if (zoneFilter === 'all') return visibleForecastDays;
    return visibleForecastDays.map((day) => ({
      ...day,
      beaches: day.beaches.filter((b) => inferBeachZone(b) === zoneFilter)
    }));
  }, [visibleForecastDays, zoneFilter]);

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
    setZoneFilter('all');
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
      const filename = `登陸天候評估_${activeDay.date}_鹽港溪至東澳南溪.png`;
      await exportDashboardToPng(dashboardRef.current, filename, () =>
        mapHandleRef.current?.captureCanvas() ?? null
      );
    } catch (err) {
      alert(`圖片匯出失敗：${err instanceof Error ? err.message : '未知錯誤'}`);
    } finally {
      setIsExporting(false);
    }
  }, [snapshot, activeDay]);

  const activeMobileTab: MobileAppTab = perspective === 'amphibious' ? 'coast21' : mobileOsintTab;

  const handleSelectMobileTab = useCallback(
    (tab: MobileAppTab) => {
      if (tab === 'coast21') {
        handleChangePerspective('amphibious');
      } else {
        setMobileOsintTab(tab);
        handleChangePerspective('osint');
      }
    },
    [handleChangePerspective]
  );

  const mobileTabTitleMap: Record<MobileAppTab, string> = {
    overview: '情報總覽',
    windows: '48h 開窗',
    map: '戰略地圖',
    ledger: '臺海台帳',
    coast21: '21段精算'
  };

  const topCommandBar = (
    <div
      className="sticky top-0 z-40 border-b border-sky-500/30 bg-[#050a14]/96 backdrop-blur-md no-print w-full max-w-full"
      data-export-ignore="true"
    >
      {/* 手機直式 App 單列頂部標頭（< 768px） */}
      <div className="flex md:hidden items-center justify-between px-3 h-12 w-full max-w-full">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
          <span className="text-sm font-black tracking-wide text-white truncate">
            北臺戰情・{mobileTabTitleMap[activeMobileTab]}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-400/40 text-[10px] font-bold text-sky-200 shrink-0">
          <Smartphone className="w-3 h-3" />
          APP 模式
        </span>
      </div>

      {/* 電腦／平板版頂部雙主視角切換列（>= 768px） */}
      <div className="hidden md:flex max-w-[1680px] mx-auto px-4 py-1.5 items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="inline-flex items-center gap-1.5 font-black tracking-wider text-sky-300 truncate">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse shrink-0" />
            TAIWAN OSINT × 北臺 21 段兩棲戰情（鹽港溪—東澳南溪）
          </span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-[10px] font-semibold text-slate-300 shrink-0">
            <Monitor className="w-3 h-3 text-sky-400" />
            電腦版
          </span>
        </div>

        <div className="inline-flex items-center rounded-lg bg-[#0d1729] p-0.5 border border-slate-700/90 shrink-0">
          <button
            type="button"
            onClick={() => handleChangePerspective('osint')}
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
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
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
              perspective === 'amphibious'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Radar className="w-3.5 h-3.5" />
            北臺 21 段兩棲精算
          </button>
        </div>
      </div>
    </div>
  );

  // 手機直式原生 App 底部 5 大主頁籤（< 768px 自動顯示，100% 滿寬無溢出）
  const mobileBottomDock = (
    <nav
      className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-slate-700/90 bg-[#050a14]/98 backdrop-blur-md px-1.5 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] no-print w-full max-w-full"
      data-export-ignore="true"
      aria-label="手機 App 底部導覽列"
    >
      <div className="grid grid-cols-5 gap-1 text-[11px] font-bold">
        {(
          [
            { id: 'overview', label: '總覽', Icon: Globe2 },
            { id: 'windows', label: '開窗', Icon: CalendarClock },
            { id: 'map', label: '地圖', Icon: MapPin },
            { id: 'ledger', label: '台帳', Icon: BarChart3 },
            { id: 'coast21', label: '21段', Icon: Radar }
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeMobileTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectMobileTab(id)}
              className={`flex flex-col items-center justify-center min-h-[46px] rounded-xl transition cursor-pointer relative ${
                active
                  ? 'text-sky-300 bg-sky-500/15'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {active && <span className="absolute top-0.5 w-6 h-0.5 rounded-full bg-sky-400" />}
              <Icon className={`w-4 h-4 mb-0.5 ${active ? 'text-sky-300' : 'text-slate-400'}`} />
              <span className="leading-none">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );

  if (perspective === 'osint') {
    return (
      <div className="min-h-screen flex flex-col w-full max-w-full overflow-x-clip bg-[#060b14] pb-[calc(4.2rem+env(safe-area-inset-bottom))] md:pb-0">
        {topCommandBar}
        <OsintDashboardView
          isMobileViewport={isMobileViewport}
          mobileTab={mobileOsintTab}
          onChangeMobileTab={setMobileOsintTab}
          onJumpToBeach3D={handleJumpToBeach3D}
        />
        {mobileBottomDock}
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
    <div className="min-h-screen flex flex-col w-full max-w-full overflow-x-clip pb-[calc(4.2rem+env(safe-area-inset-bottom))] md:pb-0">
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
              className="rounded-xl border border-sky-500/40 bg-sky-950/50 px-4 py-2 text-xs sm:text-sm font-medium text-sky-200"
              data-export-ignore="true"
            >
              {autoRefreshMsg}
            </div>
          )}

          {/* 5 大海岸分區快選列（新竹鹽港溪 → 桃園 → 林口北海岸 → 基隆東北角 → 宜蘭東澳南溪） */}
          <div
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap no-print"
            data-export-ignore="true"
          >
            <span className="text-xs font-bold text-slate-400 shrink-0 mr-1">海岸分區</span>
            {COAST_ZONES.map((z) => {
              const active = zoneFilter === z.id;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => {
                    setZoneFilter(z.id);
                    setSelectedBeachId(null);
                  }}
                  className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                    active
                      ? 'bg-sky-500 text-slate-950 border-sky-400'
                      : 'bg-[#0d1729] text-slate-200 border-slate-700 hover:border-sky-500/60'
                  }`}
                >
                  {z.label}
                </button>
              );
            })}
          </div>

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
                  days={filteredForecastDays}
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
                  days={filteredForecastDays}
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
            <div>資料來源：中央氣象署開放資料平台（6 縣市 21 段海岸・今日實測＋未來 7 日預報與潮汐）</div>
            <div className="font-mono-num">更新：{snapshot.generated_display}</div>
          </footer>
        </main>
      </div>

      {mobileBottomDock}
      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
