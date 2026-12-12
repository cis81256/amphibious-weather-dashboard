import React from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import type { HourlySlot, TideEvent } from '../types';

interface TideCurveChartProps {
  tideSchedule: TideEvent[];
  hourlySlots: HourlySlot[];
  activeSlotIndex: number | null;
}

function timeToHour(timeStr: string): number {
  const [hh, mm] = timeStr.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(hh)) return 0;
  return hh + (Number.isNaN(mm) ? 0 : mm) / 60;
}

/**
 * 24 小時潮位曲線圖：特別標出每日「滿潮 ▲」與「乾潮 ▼」之精確時刻與潮高
 */
export const TideCurveChart: React.FC<TideCurveChartProps> = ({
  tideSchedule,
  hourlySlots,
  activeSlotIndex
}) => {
  const W = 520;
  const H = 132;
  const padL = 34;
  const padR = 16;
  const padT = 26;
  const padB = 26;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;

  const allHeights = [
    ...hourlySlots.map((s) => s.tide_height_m),
    ...tideSchedule.map((t) => t.height_m)
  ];
  const minH = Math.min(-1.5, ...allHeights) - 0.3;
  const maxH = Math.max(1.5, ...allHeights) + 0.3;
  const rangeH = Math.max(0.5, maxH - minH);

  const xOf = (hour: number) => padL + (Math.max(0, Math.min(24, hour)) / 24) * innerW;
  const yOf = (h: number) => padT + ((maxH - h) / rangeH) * innerH;

  // 以逐時節點搭配滿乾潮點建構平滑折線
  const curvePts = [
    ...hourlySlots.map((s) => ({ hour: s.start_hour + 1.5, h: s.tide_height_m })),
    ...tideSchedule.map((t) => ({ hour: timeToHour(t.time), h: t.height_m }))
  ].sort((a, b) => a.hour - b.hour);

  const polylinePoints = curvePts.map((p) => `${xOf(p.hour).toFixed(1)},${yOf(p.h).toFixed(1)}`).join(' ');
  const areaPoints =
    curvePts.length > 0
      ? `${xOf(curvePts[0].hour).toFixed(1)},${(H - padB).toFixed(1)} ${polylinePoints} ${xOf(curvePts[curvePts.length - 1].hour).toFixed(1)},${(H - padB).toFixed(1)}`
      : '';

  const zeroY = yOf(0);
  const activeHour = activeSlotIndex !== null ? activeSlotIndex * 3 + 1.5 : null;

  return (
    <div className="rounded-xl border border-slate-700/80 bg-[#07101f] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="text-xs font-bold text-sky-300 tracking-wide">
          24 小時潮位曲線與滿／乾潮極值標記
        </div>
        <div className="flex items-center gap-3 text-[11px] font-semibold">
          <span className="inline-flex items-center gap-1 text-cyan-300">
            <ArrowUp className="w-3.5 h-3.5" />
            滿潮極值
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <ArrowDown className="w-3.5 h-3.5" />
            乾潮極值
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto overflow-visible">
        <defs>
          <linearGradient id="tideFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        {/* 平均海平面 0m 虛線 */}
        <line
          x1={padL}
          y1={zeroY}
          x2={W - padR}
          y2={zeroY}
          stroke="#334155"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <text x={padL - 5} y={zeroY + 3} textAnchor="end" fontSize="9" fill="#64748b" className="font-mono-num">
          0m
        </text>

        {/* 時間刻度線 (00 / 06 / 12 / 18 / 24) */}
        {[0, 6, 12, 18, 24].map((hr) => (
          <g key={hr}>
            <line
              x1={xOf(hr)}
              y1={padT}
              x2={xOf(hr)}
              y2={H - padB}
              stroke="#1e293b"
              strokeWidth="1"
            />
            <text
              x={xOf(hr)}
              y={H - 8}
              textAnchor="middle"
              fontSize="10"
              fill="#94a3b8"
              className="font-mono-num"
            >
              {String(hr).padStart(2, '0')}:00
            </text>
          </g>
        ))}

        {/* 潮位填色區域與曲線 */}
        {areaPoints && <polygon points={areaPoints} fill="url(#tideFill)" />}
        {polylinePoints && (
          <polyline
            points={polylinePoints}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        )}

        {/* 當前時間滑桿指示線 */}
        {activeHour !== null && (
          <g>
            <line
              x1={xOf(activeHour)}
              y1={padT - 4}
              x2={xOf(activeHour)}
              y2={H - padB}
              stroke="#facc15"
              strokeWidth="1.8"
              strokeDasharray="4 2"
            />
          </g>
        )}

        {/* 特別顯現：每日滿潮 ▲ 與 乾潮 ▼ 座標點與標籤 */}
        {tideSchedule.map((ev, idx) => {
          const hr = timeToHour(ev.time);
          const cx = xOf(hr);
          const cy = yOf(ev.height_m);
          const isHigh = ev.type === 'high';
          const color = isHigh ? '#22d3ee' : '#fbbf24';
          const labelY = isHigh ? Math.max(12, cy - 11) : Math.min(H - padB + 12, cy + 16);

          return (
            <g key={`${ev.type}-${ev.time}-${idx}`}>
              <circle cx={cx} cy={cy} r="6.5" fill={color} fillOpacity="0.22" />
              <circle cx={cx} cy={cy} r="3.8" fill={color} stroke="#060b14" strokeWidth="1.5" />
              <text
                x={cx}
                y={labelY}
                textAnchor="middle"
                fontSize="10"
                fontWeight="700"
                fill={color}
                className="font-mono-num"
              >
                {isHigh ? '▲' : '▼'} {ev.time} ({ev.height_m >= 0 ? '+' : ''}
                {ev.height_m.toFixed(1)}m)
              </text>
            </g>
          );
        })}
      </svg>

      {/* 下方精簡滿乾潮時間膠囊列表 */}
      {tideSchedule.length > 0 && (
        <div className="mt-2 pt-2 border-t border-slate-800/90 flex flex-wrap gap-1.5">
          {tideSchedule.map((ev, idx) => {
            const isHigh = ev.type === 'high';
            return (
              <span
                key={`pill-${idx}`}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono-num font-bold border ${
                  isHigh
                    ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40'
                    : 'bg-amber-500/15 text-amber-200 border-amber-400/40'
                }`}
              >
                {isHigh ? '▲ 滿潮' : '▼ 乾潮'} {ev.time} ({ev.height_m >= 0 ? '+' : ''}
                {ev.height_m.toFixed(1)}m)
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
