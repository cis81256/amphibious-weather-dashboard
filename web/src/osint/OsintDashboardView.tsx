import React, { useEffect, useState } from 'react';
import { Clock, Database, Printer, ShieldAlert } from 'lucide-react';
import type { OsintSnapshot } from './types';
import { OsintRiskMatrix } from './OsintRiskMatrix';
import { OsintHeatmap } from './OsintHeatmap';
import { OsintStrategicMap } from './OsintStrategicMap';
import { OsintTrendChart } from './OsintTrendChart';
import { OsintLedgerTable } from './OsintLedgerTable';
import { OsintIWBoard } from './OsintIWBoard';
import { OsintMethodology } from './OsintMethodology';

export type MobileOsintTab = 'overview' | 'windows' | 'map' | 'ledger';

interface OsintDashboardViewProps {
  isMobileViewport: boolean;
  mobileTab: MobileOsintTab;
  onChangeMobileTab?: (tab: MobileOsintTab) => void;
  onJumpToBeach3D: (beachId: string) => void;
}

const QUICK_LINKS = [
  { href: '#osint-matrix', label: '二維風險矩陣' },
  { href: '#osint-heatmap', label: '48h 開窗' },
  { href: '#osint-map', label: '戰略衛星地圖' },
  { href: '#osint-trend', label: '30 日趨勢' },
  { href: '#osint-ledger', label: '0600 台帳' },
  { href: '#osint-iw', label: '徵候預警與防衛檢核' },
  { href: '#osint-methodology', label: '作業安全上限與來源' }
];

export const OsintDashboardView: React.FC<OsintDashboardViewProps> = ({
  isMobileViewport,
  mobileTab,
  onChangeMobileTab,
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
          <h2 className="text-lg font-bold text-white">無法載入全區 OSINT 快照資料</h2>
          <p className="text-xs text-slate-300 mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-16 text-center text-sky-300 text-sm">
        正在載入全區 OSINT 即時快照...
      </div>
    );
  }

  const showSection = (tab: MobileOsintTab) => !isMobileViewport || mobileTab === tab;

  return (
    <div className="w-full max-w-[1680px] mx-auto px-3 sm:px-4 py-3 space-y-3.5 sm:space-y-4 overflow-x-clip">
      {/* 手機 App 精簡同步狀態 Widget（僅在「總覽」分頁顯示） */}
      {isMobileViewport && mobileTab === 'overview' && (
        <div className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3 flex items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-1.5 text-sky-200 font-mono-num font-bold truncate">
              <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              基準：{snapshot.sync_cutoff_label}
            </div>
            <div className="text-slate-400 truncate">
              Open-Meteo ＋ NOAA 航空即時・台帳至 {snapshot.ledger.latest_date}
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-bold text-[11px] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            A4
          </button>
        </div>
      )}

      {/* 電腦版：完整來源資訊列 ＋ 章節跳轉 ＋ A4 列印 */}
      {!isMobileViewport && (
        <div className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 space-y-3 print-surface">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d182d] border border-slate-700 text-sky-200 font-mono-num">
                <Clock className="w-3.5 h-3.5 text-sky-400" />
                全區基準：{snapshot.sync_cutoff_label}
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d182d] border border-slate-700 text-teal-200">
                <Database className="w-3.5 h-3.5 text-teal-400" />
                Open-Meteo ＋ NOAA METAR/TAF（全臺統一即時）
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0d182d] border border-slate-700 text-amber-200">
                <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                0600 台帳截至 {snapshot.ledger.latest_date}（含標記示範延續）
              </span>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              匯出 A4 簡報（自動白底列印 / PDF）
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-slate-800 no-print">
            <span className="text-[11px] font-semibold text-slate-500 shrink-0 mr-1">章節跳轉</span>
            {QUICK_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="px-2.5 py-1 rounded-full text-xs font-medium text-slate-300 bg-[#0d182d] border border-slate-700/80 hover:border-sky-400 hover:text-white transition whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </div>
        </div>
      )}

      {/* 分頁 1（總覽）或電腦版全顯 */}
      {showSection('overview') && <OsintRiskMatrix snapshot={snapshot} />}

      {/* 分頁 2（開窗）或電腦版全顯 */}
      {showSection('windows') && (
        <OsintHeatmap
          snapshot={snapshot}
          onSelectSite={(id) => {
            setSelectedSiteId(id);
          }}
          onJumpToMap={(id) => {
            setSelectedSiteId(id);
            if (isMobileViewport && onChangeMobileTab) {
              onChangeMobileTab('map');
            } else {
              document.getElementById('osint-map')?.scrollIntoView({ behavior: 'smooth' });
            }
          }}
          onJumpToBeach3D={onJumpToBeach3D}
        />
      )}

      {/* 分頁 3（地圖）或電腦版全顯 */}
      {showSection('map') && (
        <OsintStrategicMap
          snapshot={snapshot}
          selectedSiteId={selectedSiteId}
          onSelectSite={setSelectedSiteId}
          onJumpToBeach3D={onJumpToBeach3D}
        />
      )}

      {/* 分頁 4（台帳）或電腦版全顯 */}
      {showSection('ledger') && (
        <>
          <OsintTrendChart snapshot={snapshot} />
          <OsintLedgerTable snapshot={snapshot} />
        </>
      )}

      {/* 總覽分頁附徵候預警，開窗分頁附作業安全上限；電腦版依序全顯 */}
      {showSection('overview') && <OsintIWBoard snapshot={snapshot} />}
      {showSection('windows') && <OsintMethodology snapshot={snapshot} />}
    </div>
  );
};
