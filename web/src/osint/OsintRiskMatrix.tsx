import React from 'react';
import { AlertTriangle, Compass, Layers, Plane, Ship, Anchor } from 'lucide-react';
import type { OsintSnapshot, EnvAxisLevel, IWAxisLevel } from './types';

interface OsintRiskMatrixProps {
  snapshot: OsintSnapshot;
}

const IW_ROWS: Array<{ level: IWAxisLevel; label: string; sub: string }> = [
  { level: 'high', label: '高度警戒', sub: '多項徵候觸發' },
  { level: 'elevated', label: '徵候升高', sub: '異常＋徵候升高' },
  { level: 'watch', label: '常態偏警', sub: '部分指標觀察' },
  { level: 'normal', label: '常態基線', sub: '落於 30 日常態' }
];

const ENV_COLS: Array<{ level: EnvAxisLevel; label: string; sub: string }> = [
  { level: 'unfavorable', label: '不宜', sub: '多數超限受阻' },
  { level: 'marginal', label: '局部勉可', sub: '區域分化／受限' },
  { level: 'favorable', label: '適宜開窗', sub: '多點同步開窗' }
];

function getCellTone(row: IWAxisLevel, col: EnvAxisLevel): string {
  // 軍用紅藍威脅配色：有利開窗（右欄）偏紅警示；不宜登陸（左欄）偏藍防衛有利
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
    <section id="osint-matrix" className="scroll-mt-24 space-y-3.5 print-break-avoid">
      {alert?.triggered && (
        <div className="rounded-xl border-l-4 border-l-red-500 border border-red-500/40 bg-red-950/45 p-3.5 print-surface">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-red-600 text-white">
                  防誤判自動偵測・滾動視窗效應
                </span>
                <span className="text-xs font-mono-num text-red-200">
                  7 日共機變動 -{alert.drop_pct}%（{alert.prior_7d_sum} → {alert.current_7d_sum} 架次）
                </span>
              </div>
              <p className="text-xs sm:text-sm text-red-100 leading-relaxed">{alert.message}</p>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 sm:gap-4 w-full max-w-full">
        {/* Left: 2D Matrix Widget (100% mobile width, table-fixed zero overflow) */}
        <div className="lg:col-span-6 app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 print-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-sky-400 shrink-0" />
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                二維獨立風險矩陣（環境 × 徵候）
              </h2>
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/30 shrink-0">
              雙軸獨立判讀
            </span>
          </div>

          <p className="text-xs text-slate-400 mb-3 leading-relaxed">
            橫軸僅反映未來 24 小時自然環境窗口；縱軸僅反映 30 日異常統計與軍事預警徵候，避免好天氣掩蓋低徵候或壞天氣掩蓋高集結。
          </p>

          <div className="w-full max-w-full">
            <table className="w-full table-fixed border-separate border-spacing-1 sm:border-spacing-1.5 text-xs">
              <thead>
                <tr>
                  <th className="w-[74px] sm:w-28 text-left text-[10px] sm:text-[11px] font-semibold text-slate-400 pb-1">
                    徵候↑/環境→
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
                                  當前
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

        {/* Right: Biaxial Executive Summary + 7d KPIs */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-3.5 min-w-0">
          <div className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3 print-surface">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Compass className="w-4 h-4 text-sky-400 shrink-0" />
                <h2 className="text-sm sm:text-base font-bold text-white truncate">當日雙軸研判摘要</h2>
              </div>
              <span className="text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/35 shrink-0">
                自動計算
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-3 print-subsurface min-w-0">
                <div className="text-[11px] text-slate-400">X 軸・環境窗口（未來 24h）</div>
                <div className="text-sm font-bold text-sky-300 mt-0.5">{risk_matrix.env_axis.label}</div>
                <div className="text-[11px] text-slate-300 mt-1 font-mono-num">
                  開窗 {risk_matrix.env_axis.go_slots_24h} / 超限不宜 {risk_matrix.env_axis.no_go_slots_24h}（共{' '}
                  {risk_matrix.env_axis.total_slots_24h} 時段）
                </div>
              </div>

              <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-3 print-subsurface min-w-0">
                <div className="text-[11px] text-slate-400">Y 軸・軍事徵候（預警追蹤）</div>
                <div className="text-sm font-bold text-amber-300 mt-0.5">{risk_matrix.iw_axis.label}</div>
                <div className="text-[11px] text-slate-300 mt-1 font-mono-num">
                  觸發 {risk_matrix.iw_axis.triggered_count} / 觀察 {risk_matrix.iw_axis.watch_count} / 7 日異常{' '}
                  {risk_matrix.iw_axis.recent_7d_anomalies}
                </div>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-[#0d182d]/80 rounded-lg p-3 border border-slate-800 print-subsurface">
              {risk_matrix.executive_summary}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 print-surface">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>近 7 日敵機</span>
                <Plane className="w-3.5 h-3.5 text-sky-400" />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono-num text-2xl sm:text-3xl font-bold text-white">{cur7.aircraft_sum}</span>
                <span className="text-xs text-slate-400">架次</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400 font-mono-num">
                日均 {cur7.aircraft_avg} ｜ 中位 {base30.aircraft.median}
              </div>
            </div>

            <div className="rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 print-surface">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>近 7 日敵艦</span>
                <Ship className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono-num text-2xl sm:text-3xl font-bold text-white">{cur7.ships_sum}</span>
                <span className="text-xs text-slate-400">艘次</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400 font-mono-num">
                日均 {cur7.ships_avg} ｜ 中位 {base30.ships.median}
              </div>
            </div>

            <div className="rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 print-surface">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>近 7 日公務船</span>
                <Anchor className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="font-mono-num text-2xl sm:text-3xl font-bold text-white">
                  {cur7.official_vessels_sum}
                </span>
                <span className="text-xs text-slate-400">艘次</span>
              </div>
              <div className="mt-1 text-[11px] text-slate-400 font-mono-num">
                日均 {cur7.official_vessels_avg} ｜ 中位 {base30.official_vessels.median}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
