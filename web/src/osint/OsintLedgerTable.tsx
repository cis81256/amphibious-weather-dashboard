import React, { useMemo, useState } from 'react';
import { Table2, Download, Search, ExternalLink } from 'lucide-react';
import type { LedgerEntry, OsintSnapshot } from './types';
import { safeExternalUrl } from '../auth/protectedData';

interface OsintLedgerTableProps {
  snapshot: OsintSnapshot;
}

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
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const orderedDesc = [...snapshot.ledger.entries].reverse();
    const sliced = orderedDesc.slice(0, Number(range));
    return sliced.filter((row) => {
      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const hay = `${row.date} ${row.interval} ${row.adiz_text} ${row.event_tag ?? ''} ${row.source_label}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [snapshot.ledger.entries, range, query]);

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
    const header = ['日期', '統計區間', '共機架次', '共艦艘次', '公務船艘次', '特殊事件', '空域動態原文', '國防部原頁網址'];
    const rows = filtered.map((r: LedgerEntry) =>
      [
        r.date,
        r.interval,
        r.aircraft,
        r.ships,
        r.official_vessels,
        r.event_tag ?? '',
        `"${r.adiz_text.replace(/"/g, '""')}"`,
        r.source_url
      ].join(',')
    );
    downloadFile(
      `國防部共軍動態紀錄_${snapshot.ledger.latest_date}.csv`,
      '\uFEFF' + [header.join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
  };

  const exportJson = () => {
    downloadFile(
      `國防部共軍動態紀錄_${snapshot.ledger.latest_date}.json`,
      JSON.stringify(filtered, null, 2),
      'application/json;charset=utf-8'
    );
  };

  return (
    <section className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3.5 print-surface print-break-before">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Table2 className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-white">國防部每日 06:00 共軍動態紀錄</h2>
            <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/35">
              100% 國防部官網原始資料
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1 leading-relaxed">
            資料皆直接抓取國防部每日 06:00 公布之「即時軍事動態」原文；因各日空域範圍敘述不同，本表原貌呈現不強行合併。另共艦與公務船為每日公布數量加總（艘次概念），同一艘艦艇若連續數日出沒會重複計入。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print shrink-0">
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

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 no-print">
        <div className="grid grid-cols-3 sm:inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5 text-xs w-full sm:w-auto">
          {(
            [
              ['7', '近 7 日'],
              ['14', '近 14 日'],
              ['30', '全部 30 日']
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setRange(val)}
              className={`px-3 py-1.5 sm:py-1 rounded-md font-semibold transition cursor-pointer ${
                range === val ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-60">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            id="osint-ledger-search"
            name="ledgerSearch"
            aria-label="搜尋關鍵字"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜尋關鍵字（如：西南、氣球、未偵獲）"
            className="pl-8 pr-3 py-2 sm:py-1.5 text-xs rounded-lg border border-slate-700 bg-[#0d1729] text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 w-full"
          />
        </div>
      </div>

      <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-xs print-subsurface">
        <span className="font-semibold text-slate-300">目前區間合計（共 {filtered.length} 日）：</span>
        <div className="font-mono-num flex flex-wrap gap-3 sm:gap-4 text-slate-200">
          <span>
            共機 <strong className="text-sky-300">{totals.aircraft}</strong> 架次
          </span>
          <span>
            共艦 <strong className="text-emerald-300">{totals.ships}</strong> 艘次
          </span>
          <span>
            公務船 <strong className="text-amber-300">{totals.ov}</strong> 艘次
          </span>
        </div>
      </div>

      {/* 手機直式專用（< 768px）：100% 滿寬情報卡片 */}
      <div className="block md:hidden space-y-2.5">
        {filtered.map((row) => (
          <article
            key={row.date}
            className={`rounded-xl border p-3 space-y-2 ${
              row.is_aircraft_anomaly ? 'bg-red-950/35 border-red-500/45' : 'bg-[#0d182d] border-slate-700/80'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-num text-xs font-bold text-sky-300">{row.interval}</span>
              {safeExternalUrl(row.source_url) && (
                <a
                  href={safeExternalUrl(row.source_url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:underline shrink-0"
                >
                  國防部原頁
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono-num text-xs">
              <div className="rounded-lg bg-[#08101e] border border-slate-800 py-1.5">
                <div className="text-[10px] text-slate-400">共機</div>
                <div className={`text-sm font-bold ${row.is_aircraft_anomaly ? 'text-red-400' : 'text-white'}`}>
                  {row.aircraft}
                </div>
              </div>
              <div className="rounded-lg bg-[#08101e] border border-slate-800 py-1.5">
                <div className="text-[10px] text-slate-400">共艦</div>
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
                      row.event_tag.includes('聯合戰備警巡')
                        ? 'bg-red-500/20 text-red-200 border border-red-500/40'
                        : 'bg-slate-800 text-slate-300 border border-slate-700'
                    }`}
                  >
                    {row.event_tag}
                  </span>
                )}
                {row.is_aircraft_anomaly && (
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white">
                    高於平時警戒線
                  </span>
                )}
              </div>
              <p>{row.adiz_text}</p>
            </div>
          </article>
        ))}
      </div>

      {/* 電腦／平板版專用（>= 768px）：完整表格 */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-700 text-slate-400">
              <th className="py-2 pr-3 font-semibold whitespace-nowrap">統計區間（每日 06:00 截算）</th>
              <th className="py-2 px-2 font-semibold text-right">共機</th>
              <th className="py-2 px-2 font-semibold text-right">共艦</th>
              <th className="py-2 px-2 font-semibold text-right">公務船</th>
              <th className="py-2 px-3 font-semibold">國防部公布空域原文與重點標記</th>
              <th className="py-2 pl-3 font-semibold whitespace-nowrap">官方公告</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {filtered.map((row) => (
              <tr key={row.date} className={`hover:bg-slate-800/40 ${row.is_aircraft_anomaly ? 'bg-red-950/30' : ''}`}>
                <td className="py-2.5 pr-3 font-mono-num font-medium text-slate-200 whitespace-nowrap">
                  {row.interval}
                </td>
                <td className={`py-2.5 px-2 font-mono-num text-right font-bold ${row.is_aircraft_anomaly ? 'text-red-400' : 'text-white'}`}>
                  {row.aircraft}
                </td>
                <td className="py-2.5 px-2 font-mono-num text-right font-semibold text-slate-200">{row.ships}</td>
                <td className="py-2.5 px-2 font-mono-num text-right text-slate-300">{row.official_vessels}</td>
                <td className="py-2.5 px-3 text-slate-300 leading-relaxed max-w-md">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {row.event_tag && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          row.event_tag.includes('聯合戰備警巡')
                            ? 'bg-red-500/20 text-red-200 border border-red-500/40'
                            : 'bg-slate-800 text-slate-300 border border-slate-700'
                        }`}
                      >
                        {row.event_tag}
                      </span>
                    )}
                    {row.is_aircraft_anomaly && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-600 text-white">
                        高於平時警戒線
                      </span>
                    )}
                    <span>{row.adiz_text}</span>
                  </div>
                </td>
                <td className="py-2.5 pl-3 whitespace-nowrap">
                  {safeExternalUrl(row.source_url) ? (
                    <a
                      href={safeExternalUrl(row.source_url)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline font-medium"
                    >
                      國防部原頁
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-500">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
