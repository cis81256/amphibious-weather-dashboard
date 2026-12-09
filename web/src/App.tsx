import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import type { BeachAssessment, DailySnapshot } from './types';
import { loadLatestAssessment } from './lib/dataLoader';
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

  const dashboardRef = useRef<HTMLDivElement | null>(null);
  const mapHandleRef = useRef<Coastline3DMapHandle | null>(null);

  useEffect(() => {
    loadLatestAssessment()
      .then((data) => {
        setSnapshot(data);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : '資料載入失敗');
      });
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
          <h2 className="text-lg font-bold text-slate-100">無法載入評估資料</h2>
          <p className="text-xs text-slate-300 mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sky-300 text-sm font-mono-num">
        正在初始化戰情評估資料...
      </div>
    );
  }

  const allExpanded = expandedIds.size === snapshot.beaches.length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* 可匯出成單張高解析度 PNG 的完整戰情面板容器 */}
      <div ref={dashboardRef} className="flex-1 bg-[#060b14]">
        <HeaderBar
          snapshot={snapshot}
          isExporting={isExporting}
          allExpanded={allExpanded}
          onExportPng={handleExportPng}
          onToggleExpandAll={handleToggleExpandAll}
          onOpenRules={() => setRulesOpen(true)}
        />

        <main className="max-w-[1680px] mx-auto px-4 sm:px-6 py-5 space-y-5">
          {/* 戰情研判總結橫幅 */}
          <div className="rounded-lg border border-sky-500/25 bg-[#0a1426]/90 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="text-slate-200">
              <span className="font-bold text-sky-400 mr-2">[今日綜評]</span>
              {snapshot.overall_summary}
            </div>
            <div className="text-[11px] text-slate-400">{snapshot.note}</div>
          </div>

          {/* 上方：3D 立體海岸線地形圖 */}
          <Coastline3DMap
            ref={mapHandleRef}
            geojson={snapshot.geojson}
            beaches={snapshot.beaches}
            selectedBeachId={selectedBeachId}
            onSelectBeach={handleSelectBeachFromMap}
          />

          {/* 下方：各段海灘與載具評估總表（依類別彙整，點擊可展開詳細型號） */}
          <AssessmentTable
            beaches={snapshot.beaches}
            selectedBeachId={selectedBeachId}
            expandedIds={expandedIds}
            onToggleExpand={handleToggleExpand}
            onSelectBeach={handleSelectBeachFromTable}
          />

          {/* 頁尾資訊（會保留在匯出圖片底部作為出處與時間戳） */}
          <footer className="pt-2 pb-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <div>
              資料來源：中央氣象署開放資料平台 (CWA Open Data) ／ 基礎知識庫：共軍兩棲載具與桃竹海岸地理資料庫
            </div>
            <div className="font-mono-num">
              產出時間：{snapshot.generated_display} ・ 僅供氣象海象研判參考
            </div>
          </footer>
        </main>
      </div>

      <RulesModal open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
}
