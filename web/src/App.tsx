import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { BeachAssessment, DailySnapshot } from './types';
import { isDataStaleForTaipei0600, loadLatestAssessment, triggerRemoteRefresh } from './lib/dataLoader';
import { exportDashboardToPng } from './lib/exportImage';
import { HeaderBar } from './components/HeaderBar';
import { Coastline3DMap, type Coastline3DMapHandle } from './components/Coastline3DMap';
import { AssessmentTable } from './components/AssessmentTable';
import { RulesModal } from './components/RulesModal';

export default function App() {
  const [snapshot, setSnapshot] = useState<DailySnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedBeachId, setSelectedBeachId] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [isExporting, setIsExporting] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [autoRefreshMsg, setAutoRefreshMsg] = useState<string | null>(null);

  const dashboardRef = useRef<HTMLDivElement | null>(null);
  const mapHandleRef = useRef<Coastline3DMapHandle | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadLatestAssessment()
      .then(async (data) => {
        if (cancelled) return;
        setSnapshot(data);

        // 前台偵測：若資料早於最新一次台灣時間 06:00，自動觸發雲端補抓更新
        if (isDataStaleForTaipei0600(data.generated_at)) {
          setAutoRefreshMsg('偵測到資料早於今日 06:00，正在自動連線中央氣象署抓取最新數據...');
          const res = await triggerRemoteRefresh(false);
          if (cancelled) return;
          if (res.ok) {
            const fresh = await loadLatestAssessment();
            if (!cancelled) {
              setSnapshot(fresh);
              setAutoRefreshMsg(res.updated ? '✅ 已自動連線中央氣象署更新為今日最新資料！' : null);
              if (res.updated) {
                setTimeout(() => setAutoRefreshMsg(null), 5000);
              }
            }
          } else {
            // 若 Edge Function 尚未部署，不干擾正常瀏覽，僅顯示溫和提示
            setAutoRefreshMsg(null);
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : '資料載入失敗');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleExpand = useCallback((beachId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(beachId)) {
        next.delete(beachId);
      } else {
        next.add(beachId);
      }
      return next;
    });
  }, []);

  const handleToggleExpandAll = useCallback(() => {
    if (!snapshot) return;
    setExpandedIds((prev) => {
      if (prev.size === snapshot.beaches.length) {
        return new Set();
      }
      return new Set(snapshot.beaches.map((b) => b.beach_id));
    });
  }, [snapshot]);

  const handleSelectBeachFromMap = useCallback((beachId: string) => {
    setSelectedBeachId(beachId);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      next.add(beachId);
      return next;
    });
  }, []);

  const handleSelectBeachFromTable = useCallback((beach: BeachAssessment) => {
    setSelectedBeachId(beach.beach_id);
    mapHandleRef.current?.flyToBeach(beach);
  }, []);

  const handleExportPng = useCallback(async () => {
    if (!dashboardRef.current || !snapshot) return;
    setIsExporting(true);
    try {
      const filename = `登陸天候評估_${snapshot.assessment_date}_竹圍至紅毛港.png`;
      await exportDashboardToPng(dashboardRef.current, filename, () =>
        mapHandleRef.current?.captureCanvas() ?? null
      );
    } catch (err) {
      alert(`圖片匯出失敗：${err instanceof Error ? err.message : '未知錯誤'}`);
    } finally {
      setIsExporting(false);
    }
  }, [snapshot]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md rounded-xl border border-red-500/40 bg-red-950/30 p-6 text-center">
          <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-white">無法載入評估資料</h2>
          <p className="text-sm text-slate-300 mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sky-300 text-lg font-medium">
        正在載入今日海岸氣象評估...
      </div>
    );
  }

  const allExpanded = expandedIds.size === snapshot.beaches.length;

  return (
    <div className="min-h-screen flex flex-col">
      <div ref={dashboardRef} className="flex-1 bg-[#060b14]">
        <HeaderBar
          snapshot={snapshot}
          isExporting={isExporting}
          allExpanded={allExpanded}
          onExportPng={handleExportPng}
          onToggleExpandAll={handleToggleExpandAll}
          onOpenRules={() => setRulesOpen(true)}
        />

        <main className="max-w-[1600px] mx-auto px-3 sm:px-6 py-4 sm:py-5 space-y-5">
          {autoRefreshMsg && (
            <div
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-4 py-2.5 text-xs sm:text-sm font-medium text-emerald-200"
              data-export-ignore="true"
            >
              {autoRefreshMsg}
            </div>
          )}

          {/* 今日綜評大字橫幅 */}
          <div className="rounded-xl border border-sky-500/30 bg-[#0a1426] px-4 py-3 text-sm sm:text-base text-slate-100 leading-relaxed">
            <span className="font-bold text-sky-400 mr-2">今日綜評：</span>
            {snapshot.overall_summary}
          </div>

          {/* 上方：清晰 2D 海岸平面地圖 */}
          <Coastline3DMap
            ref={mapHandleRef}
            geojson={snapshot.geojson}
            beaches={snapshot.beaches}
            selectedBeachId={selectedBeachId}
            onSelectBeach={handleSelectBeachFromMap}
          />

          {/* 下方：桌機大字表格／手機大字卡片總表 */}
          <AssessmentTable
            beaches={snapshot.beaches}
            selectedBeachId={selectedBeachId}
            expandedIds={expandedIds}
            onToggleExpand={handleToggleExpand}
            onSelectBeach={handleSelectBeachFromTable}
          />

          <footer className="pt-3 pb-6 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-400">
            <div>資料來源：中央氣象署開放資料平台（每日 06:00 自動更新）</div>
            <div className="font-mono-num">更新：{snapshot.generated_display}</div>
          </footer>
        </main>
      </div>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
