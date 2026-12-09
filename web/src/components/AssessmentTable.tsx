import React from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  MapPin,
  Navigation,
  Waves,
  Wind
} from 'lucide-react';
import type { BeachAssessment, CrosswindImpact, StatusLevel } from '../types';
import { LightningBadge, VehicleSilhouetteIcon, WeatherIcon } from './TacticalIcons';

interface AssessmentTableProps {
  beaches: BeachAssessment[];
  selectedBeachId: string | null;
  expandedIds: Set<string>;
  onToggleExpand: (beachId: string) => void;
  onSelectBeach: (beach: BeachAssessment) => void;
}

const STATUS_STYLE: Record<
  StatusLevel,
  { label: string; short: string; pill: string; dot: string; borderLeft: string }
> = {
  blue: {
    label: '適合登陸',
    short: '適合',
    pill: 'bg-sky-500/18 text-sky-300 border-sky-400/45',
    dot: 'bg-sky-400 shadow-[0_0_8px_#38bdf8]',
    borderLeft: 'border-l-sky-400'
  },
  yellow: {
    label: '勉強可以',
    short: '勉強',
    pill: 'bg-yellow-500/18 text-yellow-300 border-yellow-400/45',
    dot: 'bg-yellow-400 shadow-[0_0_8px_#facc15]',
    borderLeft: 'border-l-yellow-400'
  },
  red: {
    label: '不適合登陸',
    short: '不適合',
    pill: 'bg-red-500/18 text-red-300 border-red-400/45',
    dot: 'bg-red-400 shadow-[0_0_8px_#f87171]',
    borderLeft: 'border-l-red-400'
  }
};

const CROSSWIND_STYLE: Record<CrosswindImpact, { label: string; badge: string }> = {
  none: { label: '無明顯影響', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35' },
  moderate: { label: '中度側風', badge: 'bg-yellow-500/15 text-yellow-300 border-yellow-400/35' },
  severe: { label: '顯著側風', badge: 'bg-red-500/15 text-red-300 border-red-400/40' }
};

export const AssessmentTable: React.FC<AssessmentTableProps> = ({
  beaches,
  selectedBeachId,
  expandedIds,
  onToggleExpand,
  onSelectBeach
}) => {
  return (
    <section className="rounded-xl border border-sky-500/20 bg-[#08101e]/92 shadow-[0_12px_36px_rgba(0,0,0,0.45)] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#0b1526]">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-slate-100 tracking-wide">
            各海岸區段天候海象與載具登陸評估總表
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            點擊任一海灘列可定位上方 3D 地形圖，並展開各載具類別詳細型號（含吃水線高度與個別天候限制原因）。
          </p>
        </div>
        <div className="text-[11px] font-mono-num text-slate-400">
          共 {beaches.length} 段海岸（由北向南排列）
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1260px] text-left border-collapse">
          <thead>
            <tr className="bg-[#0d192d] text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-700/80">
              <th className="py-3 px-3.5 font-semibold w-[195px]">海岸區段（由北至南）</th>
              <th className="py-3 px-3 font-semibold w-[135px]">當天天氣狀況</th>
              <th className="py-3 px-3 font-semibold w-[120px]">平均風速</th>
              <th className="py-3 px-3 font-semibold w-[105px]">浪高／海象</th>
              <th className="py-3 px-3 font-semibold w-[145px]">潮汐時刻</th>
              <th className="py-3 px-3 font-semibold w-[115px]">側風影響</th>
              <th className="py-3 px-3 font-semibold w-[115px]">潮位高度</th>
              <th className="py-3 px-3 font-semibold w-[250px]">載具類型評估（點擊展開）</th>
              <th className="py-3 px-3 font-semibold w-[125px]">最佳登陸時間</th>
              <th className="py-3 px-3.5 font-semibold min-w-[200px]">綜合影響評估</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80 text-xs">
            {beaches.map((b) => {
              const st = STATUS_STYLE[b.overall_status];
              const cw = CROSSWIND_STYLE[b.crosswind_impact];
              const isExpanded = expandedIds.has(b.beach_id);
              const isSelected = selectedBeachId === b.beach_id;

              return (
                <React.Fragment key={b.beach_id}>
                  <tr
                    onClick={() => {
                      onSelectBeach(b);
                      onToggleExpand(b.beach_id);
                    }}
                    className={`border-l-4 ${st.borderLeft} transition cursor-pointer ${
                      isSelected
                        ? 'bg-sky-500/12 hover:bg-sky-500/16'
                        : 'hover:bg-slate-800/55 bg-[#08101e]/60'
                    }`}
                  >
                    {/* 1. 海岸區段 */}
                    <td className="py-3.5 px-3.5 align-top">
                      <div className="flex items-start gap-2">
                        <span className="mt-0.5 text-slate-400">
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-sky-400" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </span>
                        <div>
                          <div className="font-bold text-slate-100 flex items-center gap-1.5">
                            <span className="font-mono-num text-[11px] text-sky-400">
                              {String(b.order).padStart(2, '0')}
                            </span>
                            {b.short_name}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                            {b.county}
                            {b.township}
                          </div>
                          <div className="mt-1 inline-block text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700/80">
                            {b.substrate_label}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 2. 天氣狀況 */}
                    <td className="py-3.5 px-3 align-top">
                      <div className="flex items-center gap-2">
                        <WeatherIcon code={b.weather_code} hasLightning={b.has_lightning} className="w-6 h-6 shrink-0" />
                        <div>
                          <div className="font-medium text-slate-200 leading-tight">{b.weather_label}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400 font-mono-num">
                            <span className="inline-flex items-center gap-0.5" title="能見度">
                              <Eye className="w-3 h-3 text-slate-500" />
                              {b.visibility_km}km
                            </span>
                            <span>雨 {b.rainfall_mm_hr}mm</span>
                            <LightningBadge active={b.has_lightning} />
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 3. 平均風速 */}
                    <td className="py-3.5 px-3 align-top">
                      <div className="flex items-center gap-1.5 font-mono-num font-bold text-slate-100 text-sm">
                        <Wind className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                        {b.avg_wind_speed_ms}
                        <span className="text-[11px] font-normal text-slate-400">m/s</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400 flex items-center gap-1">
                        <Navigation
                          className="w-3 h-3 text-sky-300 shrink-0"
                          style={{ transform: `rotate(${(b.wind_dir_deg + 180) % 360}deg)` }}
                        />
                        {b.wind_dir_label}・{b.beaufort_scale}級
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono-num">
                        陣風 {b.gust_wind_speed_ms} m/s
                      </div>
                    </td>

                    {/* 4. 浪高 */}
                    <td className="py-3.5 px-3 align-top">
                      <div className="flex items-center gap-1.5 font-mono-num font-bold text-slate-100 text-sm">
                        <Waves className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                        {b.wave_height_m.toFixed(2)}
                        <span className="text-[11px] font-normal text-slate-400">m</span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-400">{b.sea_state_label}</div>
                    </td>

                    {/* 5. 潮汐 */}
                    <td className="py-3.5 px-3 align-top">
                      <div className="space-y-1 text-[11px] font-mono-num">
                        {b.tide_summary.split('・').map((part, idx) => (
                          <div key={idx} className={idx === 0 ? 'text-sky-300' : 'text-slate-400'}>
                            {part}
                          </div>
                        ))}
                      </div>
                    </td>

                    {/* 6. 側風是否影響 */}
                    <td className="py-3.5 px-3 align-top">
                      <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${cw.badge}`}>
                        {cw.label}
                      </span>
                      <div className="mt-1 text-[11px] font-mono-num text-slate-400">
                        分量 {b.crosswind_ms} m/s
                      </div>
                    </td>

                    {/* 7. 潮位 */}
                    <td className="py-3.5 px-3 align-top font-mono-num">
                      <div className="text-slate-200 font-semibold text-xs">{b.tide_level_range_m}</div>
                      <div className="mt-1 text-[11px] text-slate-400">
                        06:00{' '}
                        <span className={b.current_tide_m >= 0 ? 'text-sky-300' : 'text-amber-300'}>
                          {b.current_tide_m >= 0 ? '+' : ''}
                          {b.current_tide_m.toFixed(2)}m
                        </span>
                      </div>
                    </td>

                    {/* 8. 載具類型（依類別彙整徽章） */}
                    <td className="py-3.5 px-3 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        {b.category_assessments.map((cat) => {
                          const cst = STATUS_STYLE[cat.status];
                          return (
                            <span
                              key={cat.category_id}
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] font-medium ${cst.pill}`}
                              title={`${cat.category_name}：適合 ${cat.counts.blue} / 勉強 ${cat.counts.yellow} / 不適合 ${cat.counts.red}`}
                            >
                              <VehicleSilhouetteIcon iconKey={cat.icon} className="w-5 h-3.5 shrink-0" />
                              <span>{cat.short_name}</span>
                            </span>
                          );
                        })}
                      </div>
                      <div className="mt-1.5 text-[10px] text-slate-500">
                        {isExpanded ? '▼ 已展開各型號與吃水線明細' : '▶ 點擊展開 10 型載具與吃水線高度'}
                      </div>
                    </td>

                    {/* 9. 最佳登陸時間 */}
                    <td className="py-3.5 px-3 align-top">
                      <div className="inline-flex items-start gap-1.5 font-mono-num text-xs font-semibold text-sky-200">
                        <Clock className="w-3.5 h-3.5 text-sky-400 mt-0.5 shrink-0" />
                        <span>{b.best_landing_window}</span>
                      </div>
                    </td>

                    {/* 10. 綜合影響評估 */}
                    <td className="py-3.5 px-3.5 align-top">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`w-2.5 h-2.5 rounded-full ${st.dot}`} />
                        <span className={`px-2 py-0.5 rounded border text-[11px] font-bold ${st.pill}`}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-300 leading-relaxed">{b.tactical_summary}</p>
                    </td>
                  </tr>

                  {/* 展開明細列：依類別列出各型載具名稱、圖示、吃水線高度、燈號與限制原因 */}
                  {isExpanded && (
                    <tr className="bg-[#050b16] border-l-4 border-l-sky-500/50">
                      <td colSpan={10} className="px-4 py-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3">
                          {b.category_assessments.map((cat) => {
                            const cst = STATUS_STYLE[cat.status];
                            return (
                              <div
                                key={cat.category_id}
                                className="rounded-lg border border-slate-800 bg-[#0a1324] p-3 flex flex-col gap-2"
                              >
                                <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                                  <div className="flex items-center gap-1.5">
                                    <VehicleSilhouetteIcon
                                      iconKey={cat.icon}
                                      className="w-6 h-4 text-sky-300 shrink-0"
                                    />
                                    <div>
                                      <div className="text-xs font-bold text-slate-100">{cat.category_name}</div>
                                      <div className="text-[10px] font-mono-num text-slate-500">{cat.name_en}</div>
                                    </div>
                                  </div>
                                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${cst.pill}`}>
                                    {cst.short}
                                  </span>
                                </div>

                                <div className="space-y-2">
                                  {cat.vehicles.map((v) => {
                                    const vst = STATUS_STYLE[v.status];
                                    return (
                                      <div
                                        key={v.vehicle_id}
                                        className="rounded-md bg-[#060d19] border border-slate-800/90 p-2"
                                      >
                                        <div className="flex items-center justify-between gap-1">
                                          <div className="font-semibold text-[11px] text-slate-100 truncate">
                                            {v.name}
                                          </div>
                                          <span
                                            className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-bold ${vst.pill}`}
                                          >
                                            {vst.short}
                                          </span>
                                        </div>
                                        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 font-mono-num">
                                          <span>吃水線：{v.draft_display}</span>
                                          {v.min_beaching_depth_m > 0 && (
                                            <span>需水深≥{v.min_beaching_depth_m}m</span>
                                          )}
                                        </div>
                                        <div className="mt-1 text-[10px] text-slate-400 leading-snug">
                                          {v.reasons.join('；')}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* 當日 24 小時逐 3 小時潮位與適宜度時間軸 */}
                        {b.hourly_slots && b.hourly_slots.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-slate-800/80">
                            <div className="text-[11px] font-semibold text-slate-400 mb-2">
                              當日逐 3 小時登陸適宜度時間軸（風速／浪高／潮位）
                            </div>
                            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                              {b.hourly_slots.map((slot) => {
                                const sst = STATUS_STYLE[slot.overall_status];
                                return (
                                  <div
                                    key={slot.time_label}
                                    className={`rounded border px-2 py-1.5 text-center font-mono-num ${sst.pill}`}
                                  >
                                    <div className="text-[10px] font-bold">{slot.time_label}</div>
                                    <div className="text-[10px] opacity-90 mt-0.5">
                                      潮 {slot.tide_height_m >= 0 ? '+' : ''}
                                      {slot.tide_height_m.toFixed(1)}m
                                    </div>
                                    <div className="text-[10px] opacity-75">
                                      浪 {slot.wave_height_m}m
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
