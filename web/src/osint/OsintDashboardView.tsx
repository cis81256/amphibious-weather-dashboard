import React, { useEffect, useState } from 'react';
import { Clock, Printer, Radio } from 'lucide-react';
import type { OsintSnapshot } from './types';
import { OsintRiskMatrix } from './OsintRiskMatrix';
import { OsintHeatmap } from './OsintHeatmap';
import { OsintStrategicMap } from './OsintStrategicMap';
import { OsintTrendChart } from './OsintTrendChart';
import { OsintLedgerTable } from './OsintLedgerTable';
import { OsintWarningIndicators, OsintForceBrief } from './OsintIWBoard';
import { OsintMethodology } from './OsintMethodology';
import { OsintPrintBriefing } from './OsintPrintBriefing';

export type OsintTab = 'overview' | 'windows' | 'ledger' | 'intel';

interface OsintDashboardViewProps {
  activeTab: OsintTab;
  onJumpToBeach3D: (beachId: string) => void;
}

export const OsintDashboardView: React.FC<OsintDashboardViewProps> = ({
  activeTab,
  onJumpToBeach3D
}) => {
  const [snapshot, setSnapshot] = useState<OsintSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedSiteId, setSelectedSiteId] = useState<string>('haihu_beach');

  useEffect(() => {
    let cancelled = false;
    const url = `${import.meta.env.BASE_URL}data/osint_snapshot.json`;
    fetch(url, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<OsintSnapshot>;
      })
      .then((data) => {
        if (cancelled) return;
        setSnapshot(data);
        if (data.sites.length > 0) setSelectedSiteId(data.sites[0].id);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (error) {
    return (
      <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-10">
        <div className="app-widget rounded-xl border border-red-500/40 bg-red-950/30 p-6 text-center max-w-lg mx-auto">
          <h2 className="text-lg font-bold text-white">無法載入公開情報快照</h2>
          <p className="text-xs text-slate-300 mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-16 text-center text-sky-300 text-sm">
        正在載入國防部公開動態與北部即時海氣象資料...
      </div>
    );
  }

  return (
    <>
      <div className="no-print w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-3 space-y-3.5 sm:space-y-4 overflow-x-clip">
        {/* 精簡單排即時狀態條（無多餘跳轉橫欄，設計語言一致） */}
        <div className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 px-3 py-2 sm:px-4 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-sky-200 font-mono-num font-bold">
              <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              更新：{snapshot.sync_cutoff_label}
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-200 font-medium">
              <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              國防部官網即時動態（至 {snapshot.ledger.latest_date}）＋ 北部海氣象
            </span>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition cursor-pointer shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="sm:hidden">A4</span>
            <span className="hidden sm:inline">匯出 A4 簡報（PDF）</span>
          </button>
        </div>

        {/* 分頁 1：戰情總覽（首頁）= 近 7 日共軍動態 ＋ 雙軸風險矩陣 ＋ 共軍異常徵候預警表 */}
        {activeTab === 'overview' && (
          <>
            <OsintRiskMatrix snapshot={snapshot} />
            <OsintWarningIndicators snapshot={snapshot} />
          </>
        )}

        {/* 分頁 2：防衛警戒時段 = 北部 5 點 48h 防衛警戒 ＋ 北部地區重點海灘、空(機)降登陸場警戒偵測 */}
        {activeTab === 'windows' && (
          <>
            <OsintHeatmap
              snapshot={snapshot}
              onSelectSite={setSelectedSiteId}
              onJumpToBeach3D={onJumpToBeach3D}
            />
            <OsintStrategicMap
              snapshot={snapshot}
              selectedSiteId={selectedSiteId}
              onSelectSite={setSelectedSiteId}
              onJumpToBeach3D={onJumpToBeach3D}
            />
          </>
        )}

        {/* 分頁 3：共軍動態紀錄 = 近 30 日共軍動態趨勢 ＋ 國防部每日 06:00 統計紀錄清單 */}
        {activeTab === 'ledger' && (
          <>
            <OsintTrendChart snapshot={snapshot} />
            <OsintLedgerTable snapshot={snapshot} />
          </>
        )}

        {/* 分頁 5：兵力與判讀說明 = 東部戰區公開兵力 ＋ 國軍防衛五大檢核 ＋ 作業安全上限與統計說明 */}
        {activeTab === 'intel' && (
          <>
            <OsintForceBrief snapshot={snapshot} />
            <OsintMethodology snapshot={snapshot} />
          </>
        )}
      </div>

      {/* 純白公務簡報 A4 PDF 專屬列印視圖（套用 official-briefing-pptx 規範，無黑色背景） */}
      <OsintPrintBriefing snapshot={snapshot} />
    </>
  );
};
