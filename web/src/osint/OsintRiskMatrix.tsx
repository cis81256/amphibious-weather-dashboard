import React from 'react';
import { AlertTriangle, Compass, Layers, Plane, Ship, Anchor } from 'lucide-react';
import type { OsintSnapshot, EnvAxisLevel, IWAxisLevel } from './types';

interface OsintRiskMatrixProps {
  snapshot: OsintSnapshot;
}

const IW_ROWS: Array<{ level: IWAxisLevel; label: string; sub: string }> = [
  { level: 'high', label: '高度警戒', sub: '多項異常升高' },
  { level: 'elevated', label: '徵候升高', sub: '架次與指標偏高' },
  { level: 'watch', label: '常態偏警', sub: '部分指標持續關注' },
  { level: 'normal', label: '常態基線', sub: '落於平時常態區間' }
];

const ENV_COLS: Array<{ level: EnvAxisLevel; label: string; sub: string }> = [
  { level: 'unfavorable', label: '低度警戒', sub: '不宜登陸／超限受阻' },
  { level: 'marginal', label: '中度警戒', sub: '局部勉可／點位分化' },
  { level: 'favorable', label: '高度警戒', sub: '多點同步適宜登陸' }
];

function getCellTone(row: IWAxisLevel, col: EnvAxisLevel): string {
  if (row === 'high') {
    return col === 'favorable'
      ? 'bg-red-600/35 border-red-400/80 text-red-100'
      : 'bg-red-500/20 border-red-400/50 text-red-200';
  }
  if (row === 'elevated') {
    return col === 'favorable'
      ? 'bg-red-500/25 border-red-400/60 text-red-100'
      : 'bg-yellow-500/18 border-yellow-400/45 text-yellow-100';
  }
  if (row === 'watch') {
    return col === 'favorable'
      ? 'bg-red-500/20 border-red-400/50 text-red-100'
      : col === 'marginal'
        ? 'bg-yellow-500/15 border-yellow-400/40 text-yellow-100'
        : 'bg-blue-500/18 border-blue-400/45 text-blue-100';
  }
  return col === 'favorable'
    ? 'bg-red-500/15 border-red-400/40 text-red-200'
    : col === 'marginal'
      ? 'bg-yellow-500/12 border-yellow-400/35 text-yellow-200'
      : 'bg-blue-500/15 border-blue-400/40 text-blue-200';
}

export const OsintRiskMatrix: React.FC<OsintRiskMatrixProps> = ({ snapshot }) => {
  const { risk_matrix, ledger } = snapshot;
  const activeEnv = risk_matrix.env_axis.level;
  const activeIW = risk_matrix.iw_axis.level;
  const cur7 = ledger.current_7d;
  const base30 = ledger.baseline_30d;
  const alert = ledger.rolling_window_alert;

  return (
    <section className="space-y-3.5 w-full max-w-full min-w-0 print-break-avoid">
      {/* 1. 近 7 日共軍動態（國防部每日 06:00 官方公布） */}
      <div className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3 print-surface">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Plane className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              近 7 日共軍動態統計（國防部每日 06:00 官方公布）
            </h2>
          </div>
          <span className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/35 shrink-0">
            最新統計至 {ledger.latest_date} 06:00
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
          <div className="rounded-xl bg-[#0d182d] border border-slate-700/75 p-3 print-subsurface min-w-0">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-400">
              <span>近 7 日共機</span>
              <Plane className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-mono-num text-2xl sm:text-3xl font-bold text-white">{cur7.aircraft_sum}</span>
              <span className="text-[11px] sm:text-xs text-slate-400">架次</span>
            </div>
            <div className="mt-1 text-[10px] sm:text-[11px] text-slate-400 font-mono-num truncate">
              日均 {cur7.aircraft_avg} ｜ 30日中位 {base30.aircraft.median}
            </div>
          </div>

          <div className="rounded-xl bg-[#0d182d] border border-slate-700/75 p-3 print-subsurface min-w-0">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-400">
              <span>近 7 日共艦</span>
              <Ship className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-mono-num text-2xl sm:text-3xl font-bold text-white">{cur7.ships_sum}</span>
              <span className="text-[11px] sm:text-xs text-slate-400">艘次</span>
            </div>
            <div className="mt-1 text-[10px] sm:text-[11px] text-slate-400 font-mono-num truncate">
              日均 {cur7.ships_avg} ｜ 30日中位 {base30.ships.median}
            </div>
          </div>

          <div className="rounded-xl bg-[#0d182d] border border-slate-700/75 p-3 print-subsurface min-w-0">
            <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-400">
              <span>近 7 日公務船</span>
              <Anchor className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-mono-num text-2xl sm:text-3xl font-bold text-white">
                {cur7.official_vessels_sum}
              </span>
              <span className="text-[11px] sm:text-xs text-slate-400">艘次</span>
            </div>
            <div className="mt-1 text-[10px] sm:text-[11px] text-slate-400 font-mono-num truncate">
              日均 {cur7.official_vessels_avg} ｜ 30日中位 {base30.official_vessels.median}
            </div>
          </div>
        </div>

        {/* 週期比較防誤判提醒（若前週高點剛好滑出 7 日視窗） */}
        {alert?.triggered && (
          <div className="rounded-lg border-l-4 border-l-amber-400 border border-amber-500/35 bg-amber-950/35 p-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40">
                    週期比較提醒・避免誤判
                  </span>
                  <span className="text-[11px] font-mono-num text-amber-200">
                    7 日共機較前週 -{alert.drop_pct}%（{alert.prior_7d_sum} → {alert.current_7d_sum} 架次）
                  </span>
                </div>
                <p className="text-xs text-amber-100/95 leading-relaxed">{alert.message}</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. 雙軸獨立風險矩陣（自然環境 × 軍事徵候） */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 w-full max-w-full">
        <div className="lg:col-span-6 app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 print-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-sky-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                雙軸獨立風險矩陣（自然環境 × 軍事徵候）
              </h2>
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/30 shrink-0">
              雙軸獨立判讀
            </span>
          </div>

          <p className="text-xs text-slate-400 mb-3 leading-relaxed">
            橫軸代表北部未來 24 小時海氣象防衛警戒程度；縱軸代表共軍活動是否異常升高。兩軸分開呈現，避免把「好天氣但無異常集結」誤看成高危機。
          </p>

          <div className="w-full max-w-full">
            <table className="w-full table-fixed border-separate border-spacing-1 sm:border-spacing-1.5 text-xs">
              <thead>
                <tr>
                  <th className="w-[74px] sm:w-28 text-left text-[10px] sm:text-[11px] font-semibold text-slate-400 pb-1">
                    徵候↑/警戒→
                  </th>
                  {ENV_COLS.map((col) => (
                    <th key={col.level} className="text-center pb-1">
                      <div className="font-bold text-slate-100 text-[11px] sm:text-xs">{col.label}</div>
                      <div className="hidden sm:block text-[10px] font-normal text-slate-400">{col.sub}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {IW_ROWS.map((row) => (
                  <tr key={row.level}>
                    <td className="pr-1 sm:pr-2 py-0.5 sm:py-1">
                      <div className="font-bold text-slate-100 text-[11px] sm:text-xs leading-tight">{row.label}</div>
                      <div className="hidden sm:block text-[10px] text-slate-400">{row.sub}</div>
                    </td>
                    {ENV_COLS.map((col) => {
                      const isActive = row.level === activeIW && col.level === activeEnv;
                      return (
                        <td key={col.level} className="p-0">
                          <div
                            className={`h-11 sm:h-12 rounded-lg border flex flex-col items-center justify-center transition px-1 text-center ${getCellTone(
                              row.level,
                              col.level
                            )} ${
                              isActive
                                ? 'ring-2 ring-sky-400 ring-offset-1 ring-offset-[#0a1324] font-bold shadow-lg shadow-sky-500/20'
                                : 'opacity-45'
                            }`}
                          >
                            {isActive ? (
                              <>
                                <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-white leading-tight">
                                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-sky-400 animate-pulse shrink-0" />
                                  當前態勢
                                </span>
                                <span className="text-[9px] sm:text-[10px] text-sky-200 truncate max-w-full">
                                  {row.label}×{col.label}
                                </span>
                              </>
                            ) : (
                              <span className="text-[10px] opacity-40">·</span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-6 app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 flex flex-col justify-between gap-3 print-surface">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-sky-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-white truncate">當日雙軸態勢摘要</h2>
              </div>
              <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-200 border border-emerald-400/35 shrink-0">
                100% 公開即時資料
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-3 print-subsurface min-w-0">
                <div className="text-[11px] text-slate-400">橫軸・北部海氣象警戒程度（未來 24h）</div>
                <div className="text-sm font-bold text-sky-300 mt-0.5">{risk_matrix.env_axis.label}</div>
                <div className="text-[11px] text-slate-300 mt-1 font-mono-num">
                  高度警戒 {risk_matrix.env_axis.go_slots_24h} / 低度警戒 {risk_matrix.env_axis.no_go_slots_24h}（共{' '}
                  {risk_matrix.env_axis.total_slots_24h} 時段）
                </div>
              </div>

              <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-3 print-subsurface min-w-0">
                <div className="text-[11px] text-slate-400">縱軸・軍事徵候預警（國防部動態）</div>
                <div className="text-sm font-bold text-amber-300 mt-0.5">{risk_matrix.iw_axis.label}</div>
                <div className="text-[11px] text-slate-300 mt-1 font-mono-num">
                  異常升高 {risk_matrix.iw_axis.triggered_count} / 持續關注 {risk_matrix.iw_axis.watch_count} / 近7日超標{' '}
                  {risk_matrix.iw_axis.recent_7d_anomalies}
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-[#0d182d]/80 rounded-lg p-3 border border-slate-800 print-subsurface">
              {risk_matrix.executive_summary}
            </p>
          </div>

          <div className="text-[11px] text-slate-400 border-t border-slate-800 pt-2 flex flex-wrap items-center justify-between gap-2">
            <span>資料來源：中華民國國防部、Open-Meteo、NOAA 航空氣象</span>
            <span className="font-mono-num">更新：{snapshot.sync_cutoff_label}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
