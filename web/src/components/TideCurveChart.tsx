import React from 'react';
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
  const H = 138;
  const padL = 36;
  const padR = 18;
  const padT = 22;
  const padB = 38;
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
    <div className="rounded-xl border border-slate-700/80 bg-[#07101f] p-2.5 w-full max-w-full overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <div className="text-sm font-bold text-sky-300 tracking-wide">
          24 小時潮位曲線與滿／乾潮極值
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num font-bold">
          {tideSchedule.map((ev, idx) => {
            const isHigh = ev.type === 'high';
            return (
              <span
                key={`pill-top-${idx}`}
                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded border ${
                  isHigh
                    ? 'bg-cyan-500/15 text-cyan-200 border-cyan-400/40'
                    : 'bg-amber-500/15 text-amber-200 border-amber-400/40'
                }`}
              >
                {isHigh ? '▲滿' : '▼乾'} {ev.time} ({ev.height_m >= 0 ? '+' : ''}
                {ev.height_m.toFixed(1)}m)
              </span>
            );
          })}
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
              y={H - 5}
              textAnchor="middle"
              fontSize="11.5"
              fill="#94a3b8"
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
          // 限制文字 X/Y 座標：高潮在曲線上緣，乾潮嚴格留出與底部時間軸 16px 以上間距避免重疊
          const labelX = Math.max(padL + 44, Math.min(W - padR - 44, cx));
          const labelY = isHigh ? Math.max(14, cy - 10) : Math.min(H - 22, cy + 15);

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
    </div>
  );
};
