import React from 'react';
import { CalendarDays } from 'lucide-react';
import type { ForecastDay, StatusLevel } from '../types';

interface ForecastHeatmapProps {
  days: ForecastDay[];
  selectedDayIndex: number;
  selectedBeachId: string | null;
  onSelectCell: (dayIndex: number, beachId: string) => void;
  onSelectDay: (dayIndex: number) => void;
}

const CELL_STYLE: Record<StatusLevel, { label: string; cls: string }> = {
  blue: {
    label: '適合',
    cls: 'bg-emerald-500/22 hover:bg-emerald-500/35 border-emerald-400/50 text-emerald-200'
  },
  yellow: {
    label: '勉強',
    cls: 'bg-yellow-500/20 hover:bg-yellow-500/32 border-yellow-400/50 text-yellow-200'
  },
  red: {
    label: '不宜',
    cls: 'bg-red-500/20 hover:bg-red-500/32 border-red-400/50 text-red-200'
  }
};

/**
 * 未來 3 日／7 日登陸窗口熱力色塊矩陣（8 段海岸 × 未來日期）
 * 點選任一格即可切換該日並展開該海灘打字機詳細簡報
 */
export const ForecastHeatmap: React.FC<ForecastHeatmapProps> = ({
  days,
  selectedDayIndex,
  selectedBeachId,
  onSelectCell,
  onSelectDay
}) => {
  if (days.length === 0) return null;
  const beachList = days[0].beaches;

  return (
    <section className="rounded-xl border border-sky-500/25 bg-[#08101e]/95 overflow-hidden shadow-xl">
      <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1526] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-sky-400" />
          <h2 className="text-balance text-sm sm:text-base font-bold text-white">
            未來 {days.length} 日登陸窗口趨勢矩陣（點擊任一格即時檢視該日情報）
          </h2>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" /> 適合
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-yellow-400" /> 勉強
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-400" /> 不宜
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-xs">
          <thead>
            <tr className="bg-[#0d192d] border-b border-slate-700/80">
              <th className="py-2.5 px-3 text-left font-bold text-slate-300 w-[165px]">海岸區段</th>
              {days.map((d, idx) => {
                const isActive = idx === selectedDayIndex;
                return (
                  <th key={d.date} className="py-2 px-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => onSelectDay(idx)}
                      className={`w-full rounded-lg px-2 py-1.5 font-mono-num transition cursor-pointer border ${
                        isActive
                          ? 'bg-sky-500/25 border-sky-400 text-white font-bold'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-xs">{d.date.slice(5)}</div>
                      <div className="text-[11px] opacity-80">{idx === 0 ? '今日' : d.weekday}</div>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {beachList.map((bMeta) => (
              <tr key={bMeta.beach_id} className="hover:bg-slate-800/35">
                <td className="py-2 px-3 font-bold text-slate-100 whitespace-nowrap">
                  <span className="font-mono-num text-sky-400 mr-1.5">
                    {String(bMeta.order).padStart(2, '0')}
                  </span>
                  {bMeta.short_name}
                </td>
                {days.map((d, dayIdx) => {
                  const cell = d.beaches.find((x) => x.beach_id === bMeta.beach_id);
                  if (!cell) return <td key={d.date} />;
                  const st = CELL_STYLE[cell.overall_status];
                  const isFocused = dayIdx === selectedDayIndex && bMeta.beach_id === selectedBeachId;
                  const firstHigh = cell.tide_schedule?.find((t) => t.type === 'high');

                  return (
                    <td key={d.date} className="p-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => onSelectCell(dayIdx, bMeta.beach_id)}
                        className={`w-full rounded-lg border px-2 py-1.5 transition cursor-pointer ${st.cls} ${
                          isFocused ? 'ring-2 ring-sky-400 ring-offset-1 ring-offset-[#08101e]' : ''
                        }`}
                      >
                        <div className="font-bold text-xs">{st.label}</div>
                        <div className="text-[10px] font-mono-num opacity-90 mt-0.5">
                          浪{cell.wave_height_m.toFixed(1)}m
                        </div>
                        {firstHigh && (
                          <div className="text-[10px] font-mono-num text-cyan-200/90">
                            ▲{firstHigh.time}
                          </div>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
