import React, { useMemo, useState } from 'react';
import { Table2, Download, Search, ExternalLink } from 'lucide-react';
import type { LedgerEntry, OsintSnapshot, VerificationStatus } from './types';

interface OsintLedgerTableProps {
  snapshot: OsintSnapshot;
}

const STATUS_BADGE: Record<VerificationStatus, { label: string; cls: string }> = {
  official_verified: { label: '官方確認', cls: 'bg-sky-500/20 text-sky-200 border border-sky-400/40' },
  media_corroborated: { label: '媒體交叉佐證', cls: 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/40' },
  pending_link: { label: '官網原頁待補', cls: 'bg-amber-500/20 text-amber-200 border border-amber-400/40' },
  demo_seed: { label: '示範延續資料', cls: 'bg-slate-800 text-slate-300 border border-slate-600' }
};

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const OsintLedgerTable: React.FC<OsintLedgerTableProps> = ({ snapshot }) => {
  const [range, setRange] = useState<'7' | '14' | '30'>('7');
  const [statusFilter, setStatusFilter] = useState<'all' | VerificationStatus>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const orderedDesc = [...snapshot.ledger.entries].reverse();
    const sliced = orderedDesc.slice(0, Number(range));
    return sliced.filter((row) => {
      if (statusFilter !== 'all' && row.verification_status !== statusFilter) return false;
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = `${row.date} ${row.interval} ${row.adiz_text} ${row.event_tag ?? ''} ${row.notes} ${row.source_label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.ledger.entries, range, statusFilter, query]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, r) => ({
        aircraft: acc.aircraft + r.aircraft,
        ships: acc.ships + r.ships,
        ov: acc.ov + r.official_vessels
      }),
      { aircraft: 0, ships: 0, ov: 0 }
    );
  }, [filtered]);

  const exportCsv = () => {
    const header = [
      'date',
      'interval',
      'aircraft',
      'ships',
      'official_vessels',
      'event_tag',
      'verification_status',
      'adiz_text',
      'source_label',
      'source_url'
    ];
    const rows = filtered.map((r: LedgerEntry) =>
      [
        r.date,
        r.interval,
        r.aircraft,
        r.ships,
        r.official_vessels,
        r.event_tag ?? '',
        r.verification_status,
        `"${r.adiz_text.replace(/"/g, '""')}"`,
        `"${r.source_label.replace(/"/g, '""')}"`,
        r.source_url
      ].join(',')
    );
    downloadFile(
      `taiwan-strait-ledger-${snapshot.ledger.latest_date}.csv`,
      '\uFEFF' + [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  const exportJson = () => {
    downloadFile(
      `taiwan-strait-ledger-${snapshot.ledger.latest_date}.json`,
      JSON.stringify(filtered, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <section
      id="osint-ledger"
      className="app-widget scroll-mt-24 rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3.5 print-surface print-break-before"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Table2 className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm sm:text-base font-bold text-white">臺海 0600 統計台帳（狀態機追蹤）</h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            每筆紀錄保留驗證狀態並拒絕合併異質空域口徑；敵艦與公務船為逐日累計艘次（非去重艦數）。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0d1729] hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            匯出 CSV
          </button>
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-700 bg-[#0d1729] hover:bg-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            匯出 JSON
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2.5 no-print">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
          <div className="grid grid-cols-3 sm:inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5 text-xs w-full sm:w-auto">
            {(
              [
                ['7', '近 7 區間'],
                ['14', '近 14 區間'],
                ['30', '全部 30 區間']
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setRange(val)}
                className={`px-2.5 py-1.5 sm:py-1 rounded-md font-semibold transition cursor-pointer ${
                  range === val ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            id="osint-ledger-status-filter"
            name="statusFilter"
            aria-label="驗證狀態篩選"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | VerificationStatus)}
            className="text-xs rounded-lg border border-slate-700 bg-[#0d1729] px-2.5 py-2 sm:py-1.5 text-slate-200 font-medium w-full sm:w-auto"
          >
            <option value="all">全部驗證狀態</option>
            <option value="official_verified">僅官方確認</option>
            <option value="media_corroborated">僅媒體交叉佐證</option>
            <option value="pending_link">僅官網原頁待補</option>
            <option value="demo_seed">僅示範延續資料</option>
          </select>
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            id="osint-ledger-search"
            name="ledgerSearch"
            aria-label="搜尋事件關鍵字"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋事件（警巡、零架次）"
            className="pl-8 pr-3 py-2 sm:py-1.5 text-xs rounded-lg border border-slate-700 bg-[#0d1729] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 w-full"
          />
        </div>
      </div>

      <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs print-subsurface">
        <span className="font-semibold text-slate-300">目前篩選小計（{filtered.length} 個區間）：</span>
        <div className="font-mono-num flex flex-wrap gap-4 text-slate-200">
          <span>
            敵機 <strong className="text-sky-300">{totals.aircraft}</strong> 架次
          </span>
          <span>
            敵艦 <strong className="text-emerald-300">{totals.ships}</strong> 艘次（非去重）
          </span>
          <span>
            公務船 <strong className="text-amber-300">{totals.ov}</strong> 艘次（非去重）
          </span>
        </div>
      </div>

      {/* 手機版專用（< 768px）：垂直卡片流（零橫向滾動壓扁） */}
      <div className="block md:hidden space-y-2.5">
        {filtered.map((row) => {
          const badge = STATUS_BADGE[row.verification_status];
          return (
            <article
              key={row.date}
              className={`rounded-xl border p-3 space-y-2 ${
                row.is_aircraft_anomaly
                  ? 'bg-red-950/35 border-red-500/45'
                  : 'bg-[#0d182d] border-slate-700/80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-num text-xs font-bold text-sky-300">{row.interval}</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${badge.cls}`}>{badge.label}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center font-mono-num text-xs">
                <div className="rounded-lg bg-[#08101e] border border-slate-800 py-1.5">
                  <div className="text-[10px] text-slate-400">敵機</div>
                  <div className={`text-sm font-bold ${row.is_aircraft_anomaly ? 'text-red-400' : 'text-white'}`}>
                    {row.aircraft}
                  </div>
                </div>
                <div className="rounded-lg bg-[#08101e] border border-slate-800 py-1.5">
                  <div className="text-[10px] text-slate-400">敵艦</div>
                  <div className="text-sm font-bold text-white">{row.ships}</div>
                </div>
                <div className="rounded-lg bg-[#08101e] border border-slate-800 py-1.5">
                  <div className="text-[10px] text-slate-400">公務船</div>
                  <div className="text-sm font-bold text-slate-200">{row.official_vessels}</div>
                </div>
              </div>

              <div className="text-xs text-slate-300 leading-relaxed space-y-1">
                <div className="flex flex-wrap gap-1">
                  {row.event_tag && (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                        row.event_tag === '聯合戰備警巡'
                          ? 'bg-red-500/20 text-red-200 border border-red-500/40'
                          : 'bg-slate-800 text-slate-300 border border-slate-700'
                      }`}
                    >
                      {row.event_tag}
                    </span>
                  )}
                  {row.is_aircraft_anomaly && (
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white">
                      逾 30 日 IQR 上界
                    </span>
                  )}
                </div>
                <p>{row.adiz_text}</p>
              </div>

              <a
                href={row.source_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline"
              >
                {row.source_label}
                <ExternalLink className="w-3 h-3" />
              </a>
            </article>
          );
        })}
      </div>

      {/* 電腦／平板版專用（>= 768px）：完整 6 欄表格 */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">統計區間（06:00–06:00）</th>
              <th className="py-2 px-2 font-semibold text-right">敵機</th>
              <th className="py-2 px-2 font-semibold text-right">敵艦</th>
              <th className="py-2 px-2 font-semibold text-right">公務船</th>
              <th className="py-2 px-3 font-semibold">空域原用語與事件標記</th>
              <th className="py-2 pl-3 font-semibold whitespace-nowrap">驗證狀態 / 來源</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {filtered.map((row) => {
              const badge = STATUS_BADGE[row.verification_status];
              return (
                <tr
                  key={row.date}
                  className={`hover:bg-slate-800/40 ${row.is_aircraft_anomaly ? 'bg-red-950/30' : ''}`}
                >
                  <td className="py-2.5 pr-3 font-mono-num font-medium text-slate-200 whitespace-nowrap">
                    {row.interval}
                  </td>
                  <td
                    className={`py-2.5 px-2 font-mono-num text-right font-bold ${
                      row.is_aircraft_anomaly ? 'text-red-400' : 'text-white'
                    }`}
                  >
                    {row.aircraft}
                  </td>
                  <td className="py-2.5 px-2 font-mono-num text-right font-semibold text-slate-200">
                    {row.ships}
                  </td>
                  <td className="py-2.5 px-2 font-mono-num text-right text-slate-300">
                    {row.official_vessels}
                  </td>
                  <td className="py-2.5 px-3 text-slate-300 leading-relaxed max-w-md">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {row.event_tag && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            row.event_tag === '聯合戰備警巡'
                              ? 'bg-red-500/20 text-red-200 border border-red-500/40'
                              : 'bg-slate-800 text-slate-300 border border-slate-700'
                          }`}
                        >
                          {row.event_tag}
                        </span>
                      )}
                      {row.is_aircraft_anomaly && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white">
                          逾 30 日 IQR 上界
                        </span>
                      )}
                      <span>{row.adiz_text}</span>
                    </div>
                  </td>
                  <td className="py-2.5 pl-3 whitespace-nowrap">
                    <div className="flex flex-col items-start gap-1">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <a
                        href={row.source_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline"
                      >
                        {row.source_label}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
