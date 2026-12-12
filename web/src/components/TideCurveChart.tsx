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

export const TideCurveChart: React.FC<TideCurveChartProps> = ({
  tideSchedule,
  hourlySlots,
  activeSlotIndex
}) => {
  const W = 560;
  const H = 160;
  const padL = 38;
  const padR = 20;
  const padT = 30;
  const padB = 30;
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
    <div className="rounded-xl border border-slate-700/80 bg-[#07101f] p-3.5 w-full max-w-full overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="text-base font-bold text-sky-300 tracking-wide">
          24 小時潮位曲線與滿／乾潮極值
        </div>
        <div className="flex items-center gap-3.5 text-sm font-semibold">
          <span className="inline-flex items-center gap-1 text-cyan-300">
            <ArrowUp className="w-4 h-4" />
            滿潮
          </span>
          <span className="inline-flex items-center gap-1 text-amber-300">
            <ArrowDown className="w-4 h-4" />
            乾潮
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block">
        <defs>
          <linearGradient id="tideFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.02" />
          </linearGradient>
        </defs>

        <line
          x1={padL}
          y1={zeroY}
          x2={W - padR}
          y2={zeroY}
          stroke="#334155"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <text x={padL - 6} y={zeroY + 4} textAnchor="end" fontSize="11" fill="#94a3b8" className="font-mono-num">
          0m
        </text>

        {[0, 6, 12, 18, 24].map((hr) => (
          <g key={hr}>
            <line x1={xOf(hr)} y1={padT} x2={xOf(hr)} y2={H - padB} stroke="#1e293b" strokeWidth="1" />
            <text
              x={xOf(hr)}
              y={H - 8}
              textAnchor="middle"
              fontSize="12"
              fill="#cbd5e1"
              className="font-mono-num"
            >
              {String(hr).padStart(2, '0')}:00
            </text>
          </g>
        ))}

        {areaPoints && <polygon points={areaPoints} fill="url(#tideFill)" />}
        {polylinePoints && (
          <polyline
            points={polylinePoints}
            fill="none"
            stroke="#38bdf8"
            strokeWidth="2.6"
            strokeLinejoin="round"
          />
        )}

        {activeHour !== null && (
          <line
            x1={xOf(activeHour)}
            y1={padT - 6}
            x2={xOf(activeHour)}
            y2={H - padB}
            stroke="#facc15"
            strokeWidth="2.2"
            strokeDasharray="4 2"
          />
        )}

        {tideSchedule.map((ev, idx) => {
          const hr = timeToHour(ev.time);
          const cx = xOf(hr);
          const cy = yOf(ev.height_m);
          const isHigh = ev.type === 'high';
          const color = isHigh ? '#22d3ee' : '#fbbf24';
          // 限制文字 X 座標不超出左右安全邊界
          const labelX = Math.max(padL + 44, Math.min(W - padR - 44, cx));
          const labelY = isHigh ? Math.max(16, cy - 12) : Math.min(H - padB + 16, cy + 18);

          return (
            <g key={`${ev.type}-${ev.time}-${idx}`}>
              <circle cx={cx} cy={cy} r="7.5" fill={color} fillOpacity="0.22" />
              <circle cx={cx} cy={cy} r="4.5" fill={color} stroke="#060b14" strokeWidth="1.6" />
              <text
                x={labelX}
                y={labelY}
                textAnchor="middle"
                fontSize="12"
                fontWeight="700"
                fill={color}
                className="font-mono-num"
              >
                {isHigh ? '▲' : '▼'} {ev.time}
              </text>
            </g>
          );
        })}
      </svg>

      {tideSchedule.length > 0 && (
        <div className="mt-2.5 pt-2.5 border-t border-slate-800/90 flex flex-wrap gap-2">
          {tideSchedule.map((ev, idx) => {
            const isHigh = ev.type === 'high';
            return (
              <span
                key={`pill-${idx}`}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-sm font-mono-num font-bold border ${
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
