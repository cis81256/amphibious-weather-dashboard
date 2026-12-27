import React, { useState } from 'react';
import { BarChart3, Info } from 'lucide-react';
import type { OsintSnapshot } from './types';

interface OsintTrendChartProps {
  snapshot: OsintSnapshot;
}

type MetricKey = 'aircraft' | 'ships' | 'official_vessels';

const METRIC_META: Record<MetricKey, { label: string; unit: string; color: string }> = {
  aircraft: { label: '敵機（架次）', unit: '架次', color: '#38bdf8' },
  ships: { label: '敵艦（艘次）', unit: '艘次', color: '#34d399' },
  official_vessels: { label: '公務船（艘次）', unit: '艘次', color: '#fbbf24' }
};

export const OsintTrendChart: React.FC<OsintTrendChartProps> = ({ snapshot }) => {
  const [metric, setMetric] = useState<MetricKey>('aircraft');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const entries = snapshot.ledger.entries.slice(-30);
  const stats = snapshot.ledger.baseline_30d[metric];
  const meta = METRIC_META[metric];

  const values = entries.map((e) => e[metric]);
  const maxVal = Math.max(stats.upper_fence * 1.15, ...values, 5);

  const svgW = 920;
  const svgH = 260;
  const padL = 44;
  const padR = 20;
  const padT = 26;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const barStep = plotW / Math.max(1, entries.length);
  const barW = Math.max(8, barStep * 0.62);
  const yPos = (val: number) => padT + plotH - (val / maxVal) * plotH;

  const q1Y = yPos(stats.q1);
  const q3Y = yPos(stats.q3);
  const medY = yPos(stats.median);
  const fenceY = yPos(stats.upper_fence);
  const hovered = hoverIdx !== null ? entries[hoverIdx] : null;

  return (
    <section
      id="osint-trend"
      className="app-widget scroll-mt-24 rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3.5 print-surface print-break-avoid"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <BarChart3 className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm sm:text-base font-bold text-white">
              30 日臺海動態趨勢與 IQR 統計異常基線
            </h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-500/15 text-amber-200 border border-amber-400/35">
              30 日中位數 ＋ Q1–Q3 常態帶 ＋ 異常上界
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            改以 30 日四分位距（IQR）取代單純前後 7 日增減比較，並標記「聯合戰備警巡」與「零架次日」。
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5 text-xs no-print self-start">
          {(Object.keys(METRIC_META) as MetricKey[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMetric(key)}
              className={`px-3 py-1 rounded-md font-semibold transition cursor-pointer ${
                metric === key ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {METRIC_META[key].label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
        <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 px-3 py-2 print-subsurface">
          <div className="text-slate-400">30 日中位數（Median）</div>
          <div className="font-mono-num text-base font-bold text-sky-300 mt-0.5">
            {stats.median} {meta.unit}
          </div>
        </div>
        <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 px-3 py-2 print-subsurface">
          <div className="text-slate-400">常態帶（Q1 – Q3）</div>
          <div className="font-mono-num text-base font-bold text-slate-100 mt-0.5">
            {stats.q1} – {stats.q3} {meta.unit}
          </div>
        </div>
        <div className="rounded-lg bg-red-950/40 border border-red-500/35 px-3 py-2 print-subsurface">
          <div className="text-red-300">異常上界（Q3 + 1.5×IQR）</div>
          <div className="font-mono-num text-base font-bold text-red-400 mt-0.5">
            &gt; {stats.upper_fence} {meta.unit}
          </div>
        </div>
        <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 px-3 py-2 print-subsurface">
          <div className="text-slate-400">近 7 日總計 vs. 前 7 日</div>
          <div className="font-mono-num text-base font-bold text-slate-100 mt-0.5">
            {metric === 'aircraft'
              ? `${snapshot.ledger.current_7d.aircraft_sum} vs ${snapshot.ledger.prior_7d.aircraft_sum}`
              : metric === 'ships'
                ? `${snapshot.ledger.current_7d.ships_sum} vs ${snapshot.ledger.prior_7d.ships_sum}`
                : `${snapshot.ledger.current_7d.official_vessels_sum} vs ${snapshot.ledger.prior_7d.official_vessels_sum}`}
          </div>
        </div>
      </div>

      {/* 手機直式專用（< 768px）：100% 滿寬近 14 日趨勢圖（免橫向滑動、絕不超出邊界） */}
      <div className="block md:hidden w-full max-w-full overflow-hidden">
        {(() => {
          const mEntries = entries.slice(-14);
          const mW = 360;
          const mH = 190;
          const mPadL = 28;
          const mPadR = 10;
          const mPadT = 22;
          const mPadB = 26;
          const mPlotW = mW - mPadL - mPadR;
          const mPlotH = mH - mPadT - mPadB;
          const mStep = mPlotW / Math.max(1, mEntries.length);
          const mBarW = Math.max(10, mStep * 0.64);
          const mY = (v: number) => mPadT + mPlotH - (v / maxVal) * mPlotH;
          return (
            <svg viewBox={`0 0 ${mW} ${mH}`} className="w-full h-auto block">
              <rect
                x={mPadL}
                y={mY(stats.q3)}
                width={mPlotW}
                height={Math.max(2, mY(stats.q1) - mY(stats.q3))}
                fill="#334155"
                fillOpacity="0.45"
              />
              <line x1={mPadL} y1={mPadT + mPlotH} x2={mW - mPadR} y2={mPadT + mPlotH} stroke="#475569" strokeWidth="1" />
              <line x1={mPadL} y1={mY(stats.median)} x2={mW - mPadR} y2={mY(stats.median)} stroke="#38bdf8" strokeWidth="1.2" strokeDasharray="4 3" />
              <line x1={mPadL} y1={mY(stats.upper_fence)} x2={mW - mPadR} y2={mY(stats.upper_fence)} stroke="#f87171" strokeWidth="1.3" strokeDasharray="3 3" />
              <text x={mPadL - 4} y={mY(stats.upper_fence) + 3} textAnchor="end" fontSize="8.5" fill="#f87171" fontFamily="JetBrains Mono">
                {stats.upper_fence}
              </text>
              <text x={mW - mPadR} y={mY(stats.upper_fence) - 4} textAnchor="end" fontSize="8.5" fill="#f87171">
                異常上界（近14日）
              </text>
              {mEntries.map((entry, idx) => {
                const val = entry[metric];
                const x = mPadL + idx * mStep + (mStep - mBarW) / 2;
                const y = mY(val);
                const h = Math.max(2, mPadT + mPlotH - y);
                const isAnom = val > stats.upper_fence;
                return (
                  <g key={entry.date} onClick={() => setHoverIdx(entries.length - 14 + idx)} className="cursor-pointer">
                    <rect x={x} y={y} width={mBarW} height={h} fill={isAnom ? '#ef4444' : meta.color} rx="2" />
                    {val > 0 && (
                      <text x={x + mBarW / 2} y={y - 3} textAnchor="middle" fontSize="8" fontWeight="700" fill={isAnom ? '#fca5a5' : '#e2e8f0'} fontFamily="JetBrains Mono">
                        {val}
                      </text>
                    )}
                    {(idx % 3 === 0 || idx === mEntries.length - 1) && (
                      <text x={x + mBarW / 2} y={mH - 8} textAnchor="middle" fontSize="8" fill="#94a3b8" fontFamily="JetBrains Mono">
                        {entry.date.slice(5)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          );
        })()}
      </div>

      {/* 電腦／平板版專用（>= 768px）：完整 30 日趨勢圖 */}
      <div className="hidden md:block w-full overflow-x-auto">
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[680px] h-auto">
          <rect
            x={padL}
            y={q3Y}
            width={plotW}
            height={Math.max(2, q1Y - q3Y)}
            fill="#334155"
            fillOpacity="0.45"
          />
          <line x1={padL} y1={padT + plotH} x2={svgW - padR} y2={padT + plotH} stroke="#475569" strokeWidth="1" />
          <line
            x1={padL}
            y1={medY}
            x2={svgW - padR}
            y2={medY}
            stroke="#38bdf8"
            strokeWidth="1.4"
            strokeDasharray="5 4"
          />
          <text x={padL - 6} y={medY + 3} textAnchor="end" fontSize="10" fill="#38bdf8" fontFamily="JetBrains Mono">
            {stats.median}
          </text>
          <line
            x1={padL}
            y1={fenceY}
            x2={svgW - padR}
            y2={fenceY}
            stroke="#f87171"
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <text x={padL - 6} y={fenceY + 3} textAnchor="end" fontSize="10" fill="#f87171" fontFamily="JetBrains Mono">
            {stats.upper_fence}
          </text>
          <text x={svgW - padR} y={fenceY - 5} textAnchor="end" fontSize="9.5" fill="#f87171" fontWeight="600">
            30 日 IQR 異常上界 ({stats.upper_fence})
          </text>

          {entries.length >= 7 && (
            <rect
              x={padL + (entries.length - 7) * barStep - 2}
              y={padT - 8}
              width={7 * barStep + 4}
              height={plotH + 8}
              fill="#facc15"
              fillOpacity="0.08"
              stroke="#facc15"
              strokeWidth="1"
              strokeDasharray="3 2"
              rx="4"
            />
          )}

          {entries.map((entry, idx) => {
            const val = entry[metric];
            const x = padL + idx * barStep + (barStep - barW) / 2;
            const y = yPos(val);
            const h = Math.max(2, padT + plotH - y);
            const isAnom = val > stats.upper_fence;
            const isJoint = entry.event_tag === '聯合戰備警巡';
            const fill = isAnom ? '#ef4444' : meta.color;

            return (
              <g
                key={entry.date}
                onMouseEnter={() => setHoverIdx(idx)}
                onMouseLeave={() => setHoverIdx(null)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  fill={fill}
                  rx="2.5"
                  opacity={hoverIdx === null || hoverIdx === idx ? (entry.verification_status === 'demo_seed' ? 0.78 : 1) : 0.35}
                />
                {val > 0 && (isAnom || idx >= entries.length - 7 || hoverIdx === idx) && (
                  <text
                    x={x + barW / 2}
                    y={y - 4}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="700"
                    fill={isAnom ? '#fca5a5' : '#e2e8f0'}
                    fontFamily="JetBrains Mono"
                  >
                    {val}
                  </text>
                )}
                {isJoint && metric === 'aircraft' && (
                  <text
                    x={x + barW / 2}
                    y={Math.max(11, y - 15)}
                    textAnchor="middle"
                    fontSize="9"
                    fontWeight="700"
                    fill="#fca5a5"
                  >
                    ★警巡
                  </text>
                )}
                {(idx % 3 === 0 || idx === entries.length - 1) && (
                  <text
                    x={x + barW / 2}
                    y={svgH - 12}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="#94a3b8"
                    fontFamily="JetBrains Mono"
                  >
                    {entry.date.slice(5)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-[#0d182d] border border-slate-700/70 rounded-lg px-3.5 py-2 print-subsurface">
        {hovered ? (
          <div className="flex flex-wrap items-center gap-3 text-slate-200">
            <span className="font-mono-num font-bold text-sky-300">{hovered.interval}</span>
            <span>
              敵機 <strong>{hovered.aircraft}</strong> ｜ 敵艦 <strong>{hovered.ships}</strong> ｜ 公務船{' '}
              <strong>{hovered.official_vessels}</strong>
            </span>
            {hovered.event_tag && (
              <span className="px-2 py-0.5 rounded bg-red-500/20 text-red-200 border border-red-500/40 font-bold">
                {hovered.event_tag}
              </span>
            )}
            <span className="text-slate-300">{hovered.adiz_text}</span>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-slate-400">
            <Info className="w-4 h-4 text-sky-400 shrink-0" />
            <span>黃色虛線框為最近 7 日視窗；灰帶為 30 日常態區間（Q1–Q3）。滑鼠移至長條可檢視當日空域原文。</span>
          </div>
        )}
      </div>
    </section>
  );
};
