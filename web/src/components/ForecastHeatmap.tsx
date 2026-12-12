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
    cls: 'bg-emerald-500/22 hover:bg-emerald-500/35 border-emerald-400/55 text-emerald-100'
  },
  yellow: {
    label: '勉強',
    cls: 'bg-yellow-500/20 hover:bg-yellow-500/32 border-yellow-400/55 text-yellow-100'
  },
  red: {
    label: '不宜',
    cls: 'bg-red-500/20 hover:bg-red-500/32 border-red-400/55 text-red-100'
  }
};

export const ForecastHeatmap: React.FC<ForecastHeatmapProps> = ({
  days,
  selectedDayIndex,
  selectedBeachId,
  onSelectCell,
  onSelectDay
}) => {
  if (days.length === 0) return null;
  const beachList = days[0].beaches;
  const activeDay = days[selectedDayIndex] || days[0];

  return (
    <section className="rounded-xl border border-sky-500/25 bg-[#08101e]/95 overflow-hidden shadow-xl w-full max-w-full">
      <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1526] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarDays className="w-5 h-5 text-sky-400 shrink-0" />
          <h2 className="text-balance text-base sm:text-lg font-bold text-white">
            未來 {days.length} 日登陸窗口趨勢（點選切換日期與海灘）
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-200">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-emerald-400" /> 適合
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-yellow-400" /> 勉強
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-red-400" /> 不宜
          </span>
        </div>
      </div>

      {/* 手機／窄版專用：日期膠囊＋2欄自適應大字卡片（零橫向溢出） */}
      <div className="block lg:hidden p-3 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {days.map((d, idx) => {
            const active = idx === selectedDayIndex;
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => onSelectDay(idx)}
                className={`px-3 py-1.5 rounded-lg text-sm font-mono-num font-bold border transition cursor-pointer ${
                  active
                    ? 'bg-sky-500 text-slate-950 border-sky-400'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {idx === 0 ? `今日 ${d.date.slice(5)}` : `${d.date.slice(5)} ${d.weekday}`}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {activeDay.beaches.map((cell) => {
            const st = CELL_STYLE[cell.overall_status];
            const firstHigh = cell.tide_schedule?.find((t) => t.type === 'high');
            const isFocused = cell.beach_id === selectedBeachId;
            return (
              <button
                key={cell.beach_id}
                type="button"
                onClick={() => onSelectCell(selectedDayIndex, cell.beach_id)}
                className={`w-full text-left rounded-xl border p-3 transition cursor-pointer ${st.cls} ${
                  isFocused ? 'ring-2 ring-sky-400' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-white truncate">
                    {String(cell.order).padStart(2, '0')} {cell.short_name}
                  </span>
                  <span className="text-sm font-black shrink-0">{st.label}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm font-mono-num opacity-95">
                  <span>浪 {cell.wave_height_m.toFixed(1)}m</span>
                  <span>風 {cell.avg_wind_speed_ms}m/s</span>
                  {firstHigh && <span className="text-cyan-200">▲滿潮 {firstHigh.time}</span>}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 寬螢幕桌機專用：全寬自適應矩陣表格（無橫向捲軸） */}
      <div className="hidden lg:block w-full">
        <table className="w-full table-fixed border-collapse text-sm">
          <thead>
            <tr className="bg-[#0d192d] border-b border-slate-700/80">
              <th className="py-3 px-3 text-left font-bold text-slate-200 w-[190px]">海岸區段</th>
              {days.map((d, idx) => {
                const isActive = idx === selectedDayIndex;
                return (
                  <th key={d.date} className="py-2.5 px-1.5 text-center">
                    <button
                      type="button"
                      onClick={() => onSelectDay(idx)}
                      className={`w-full rounded-lg px-2 py-2 font-mono-num transition cursor-pointer border ${
                        isActive
                          ? 'bg-sky-500/25 border-sky-400 text-white font-bold'
                          : 'bg-slate-900/60 border-slate-800 text-slate-200 hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-sm font-bold">{d.date.slice(5)}</div>
                      <div className="text-xs opacity-85">{idx === 0 ? '今日' : d.weekday}</div>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {beachList.map((bMeta) => (
              <tr key={bMeta.beach_id} className="hover:bg-slate-800/35">
                <td className="py-2.5 px-3 text-base font-bold text-slate-100 truncate">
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
                        className={`w-full rounded-lg border px-1.5 py-2 transition cursor-pointer ${st.cls} ${
                          isFocused ? 'ring-2 ring-sky-400 ring-offset-1 ring-offset-[#08101e]' : ''
                        }`}
                      >
                        <div className="font-bold text-sm">{st.label}</div>
                        <div className="text-xs font-mono-num opacity-95 mt-0.5">
                          浪{cell.wave_height_m.toFixed(1)}m
                        </div>
                        {firstHigh && (
                          <div className="text-xs font-mono-num text-cyan-200">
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
