import React from 'react';
import { CalendarDays } from 'lucide-react';
import type { ForecastDay, StatusLevel } from '../types';

interface ForecastHeatmapProps {
  days: ForecastDay[];
  selectedDayIndex: number;
  selectedBeachId: string | null;
  compact?: boolean;
  onSelectCell: (dayIndex: number, beachId: string) => void;
  onSelectDay: (dayIndex: number) => void;
}

const CELL_STYLE: Record<StatusLevel, { label: string; cls: string }> = {
  blue: {
    label: '適合',
    cls: 'bg-emerald-500/22 hover:bg-emerald-500/38 border-emerald-400/55 text-emerald-100'
  },
  yellow: {
    label: '勉強',
    cls: 'bg-yellow-500/20 hover:bg-yellow-500/35 border-yellow-400/55 text-yellow-100'
  },
  red: {
    label: '不宜',
    cls: 'bg-red-500/20 hover:bg-red-500/35 border-red-400/55 text-red-100'
  }
};

/**
 * 未來 7 日登陸窗口趨勢矩陣：
 * 16:9 桌機下自動鎖定為左側精簡高度，8 段海岸 × 7 日一屏完整呈現，
 * 點選任一格或日期即刻與右側地圖／打字機情報面板同步聯動。
 */
export const ForecastHeatmap: React.FC<ForecastHeatmapProps> = ({
  days,
  selectedDayIndex,
  selectedBeachId,
  compact = false,
  onSelectCell,
  onSelectDay
}) => {
  if (days.length === 0) return null;
  const beachList = days[0].beaches;
  const activeDay = days[selectedDayIndex] || days[0];

  return (
    <section
      className={`rounded-xl border border-sky-500/25 bg-[#08101e]/95 overflow-hidden shadow-xl w-full max-w-full flex flex-col ${
        compact ? 'lg:h-[calc(100dvh-136px)] lg:min-h-[430px] lg:max-h-[780px]' : ''
      }`}
    >
      <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0b1526] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <CalendarDays className="w-4 h-4 text-sky-400 shrink-0" />
          <h2 className="text-balance text-sm sm:text-base font-bold text-white truncate">
            未來 7 日趨勢矩陣（點擊即時聯動右側）
          </h2>
        </div>
        <div className="flex items-center gap-2.5 text-xs text-slate-200 shrink-0">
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

      {/* 手機／窄版專用：日期膠囊＋卡片（零橫向溢出） */}
      <div className="block lg:hidden p-3 space-y-2.5">
        <div className="flex flex-wrap gap-1.5">
          {days.map((d, idx) => {
            const active = idx === selectedDayIndex;
            return (
              <button
                key={d.date}
                type="button"
                onClick={() => onSelectDay(idx)}
                className={`px-2.5 py-1 rounded-lg text-xs sm:text-sm font-mono-num font-bold border transition cursor-pointer ${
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

        <div className="grid grid-cols-2 gap-2">
          {activeDay.beaches.map((cell) => {
            const st = CELL_STYLE[cell.overall_status];
            const isFocused = cell.beach_id === selectedBeachId;
            return (
              <button
                key={cell.beach_id}
                type="button"
                onClick={() => onSelectCell(selectedDayIndex, cell.beach_id)}
                className={`w-full text-left rounded-lg border p-2.5 transition cursor-pointer ${st.cls} ${
                  isFocused ? 'ring-2 ring-sky-400' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-sm font-bold text-white truncate">
                    {String(cell.order).padStart(2, '0')} {cell.short_name}
                  </span>
                  <span className="text-xs font-black shrink-0">{st.label}</span>
                </div>
                <div className="mt-1 text-xs font-mono-num opacity-90">
                  浪 {cell.wave_height_m.toFixed(1)}m・風 {cell.avg_wind_speed_ms}m/s
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 16:9 桌機專用：8 列一屏完整不裁切，左側聯動矩陣 */}
      <div className="hidden lg:flex flex-col flex-1 min-h-0 overflow-y-auto p-2">
        <table className="w-full h-full table-fixed border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800">
              <th className="py-1.5 px-2 text-left font-bold text-slate-300 w-[132px]">海岸區段</th>
              {days.map((d, idx) => {
                const isActive = idx === selectedDayIndex;
                return (
                  <th key={d.date} className="py-1 px-0.5 text-center">
                    <button
                      type="button"
                      onClick={() => onSelectDay(idx)}
                      className={`w-full rounded-md px-1 py-1 font-mono-num transition cursor-pointer border ${
                        isActive
                          ? 'bg-sky-500/25 border-sky-400 text-white font-bold'
                          : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-xs font-bold leading-tight">{d.date.slice(5)}</div>
                      <div className="text-[10px] opacity-80 leading-tight">{idx === 0 ? '今日' : d.weekday}</div>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {beachList.map((bMeta) => {
              const isRowSelected = bMeta.beach_id === selectedBeachId;
              return (
                <tr
                  key={bMeta.beach_id}
                  className={isRowSelected ? 'bg-sky-500/10' : 'hover:bg-slate-800/35'}
                >
                  <td className="py-1 px-2 text-xs sm:text-[13px] font-bold text-slate-100 truncate">
                    <span className="font-mono-num text-sky-400 mr-1">
                      {String(bMeta.order).padStart(2, '0')}
                    </span>
                    {bMeta.short_name}
                  </td>
                  {days.map((d, dayIdx) => {
                    const cell = d.beaches.find((x) => x.beach_id === bMeta.beach_id);
                    if (!cell) return <td key={d.date} />;
                    const st = CELL_STYLE[cell.overall_status];
                    const isFocused = dayIdx === selectedDayIndex && bMeta.beach_id === selectedBeachId;

                    return (
                      <td key={d.date} className="p-0.5 text-center">
                        <button
                          type="button"
                          onClick={() => onSelectCell(dayIdx, bMeta.beach_id)}
                          className={`w-full rounded-md border px-1 py-1.5 transition cursor-pointer ${st.cls} ${
                            isFocused ? 'ring-2 ring-sky-400 ring-offset-1 ring-offset-[#08101e]' : ''
                          }`}
                          title={`${bMeta.short_name}｜${d.date}：${st.label}（浪高 ${cell.wave_height_m}m）`}
                        >
                          <div className="font-bold text-xs leading-tight">{st.label}</div>
                          <div className="text-[10px] font-mono-num opacity-90 leading-tight mt-0.5">
                            {cell.wave_height_m.toFixed(1)}m
                          </div>
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
