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

interface OsintDashboardViewProps {
  onJumpToBeach3D: (beachId: string) => void;
}

const QUICK_LINKS = [
  { href: '#osint-matrix', label: '二維風險矩陣' },
  { href: '#osint-heatmap', label: '48h 開窗熱力圖' },
  { href: '#osint-map', label: '戰略衛星地圖' },
  { href: '#osint-trend', label: '30 日 IQR 趨勢' },
  { href: '#osint-ledger', label: '0600 台帳' },
  { href: '#osint-iw', label: 'I&W 與紅軍檢核' },
  { href: '#osint-methodology', label: '硬門檻與口徑' }
];

export const OsintDashboardView: React.FC<OsintDashboardViewProps> = ({ onJumpToBeach3D }) => {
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
      <div className="max-w-[1680px] mx-auto px-4 py-10">
        <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-6 text-center max-w-lg mx-auto">
          <h2 className="text-lg font-bold text-white">無法載入全區 OSINT 快照資料</h2>
          <p className="text-xs text-slate-300 mt-2">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="max-w-[1680px] mx-auto px-4 py-16 text-center text-sky-300 text-sm">
        正在載入全區 OSINT 即時快照...
      </div>
    );
  }

  return (
    <div className="max-w-[1680px] mx-auto px-3 sm:px-4 py-3 space-y-4">
      {/* Sub-header: Provenance + Quick Jump + A4 Print */}
      <div className="rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 space-y-3 print-surface">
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

        <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-800 no-print">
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

      <OsintRiskMatrix snapshot={snapshot} />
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
      <OsintTrendChart snapshot={snapshot} />
      <OsintLedgerTable snapshot={snapshot} />
      <OsintIWBoard snapshot={snapshot} />
      <OsintMethodology snapshot={snapshot} />
    </div>
  );
};
