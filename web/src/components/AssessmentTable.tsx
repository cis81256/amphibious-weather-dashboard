import React from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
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
    pill: 'bg-sky-500/20 text-sky-200 border-sky-400/55',
    dot: 'bg-sky-400 shadow-[0_0_8px_#38bdf8]',
    borderLeft: 'border-l-sky-400'
  },
  yellow: {
    label: '勉強可以',
    short: '勉強',
    pill: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/55',
    dot: 'bg-yellow-400 shadow-[0_0_8px_#facc15]',
    borderLeft: 'border-l-yellow-400'
  },
  red: {
    label: '不適合',
    short: '不宜',
    pill: 'bg-red-500/20 text-red-200 border-red-400/55',
    dot: 'bg-red-400 shadow-[0_0_8px_#f87171]',
    borderLeft: 'border-l-red-400'
  }
};

const CROSSWIND_STYLE: Record<CrosswindImpact, { label: string; badge: string }> = {
  none: { label: '側風無影響', badge: 'bg-emerald-500/18 text-emerald-200 border-emerald-400/40' },
  moderate: { label: '側風偏強', badge: 'bg-yellow-500/18 text-yellow-200 border-yellow-400/45' },
  severe: { label: '強側風影響', badge: 'bg-red-500/20 text-red-200 border-red-400/50' }
};

/**
 * 展開後的載具明細卡片（桌機與手機共用，字體大、高對比）
 */
const ExpandedVehicleDetails: React.FC<{ beach: BeachAssessment }> = ({ beach }) => (
  <div className="space-y-4">
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
      {beach.category_assessments.map((cat) => {
        const cst = STATUS_STYLE[cat.status];
        return (
          <div
            key={cat.category_id}
            className="rounded-xl border border-slate-700/80 bg-[#0b1528] p-3.5 flex flex-col gap-2.5"
          >
            <div className="flex items-center justify-between border-b border-slate-700/80 pb-2">
              <div className="flex items-center gap-2">
                <VehicleSilhouetteIcon iconKey={cat.icon} className="w-7 h-5 text-sky-300 shrink-0" />
                <span className="text-sm font-bold text-white">{cat.short_name}</span>
              </div>
              <span className={`px-2 py-0.5 rounded-md border text-xs font-bold ${cst.pill}`}>
                {cst.short}
              </span>
            </div>

            <div className="space-y-2.5">
              {cat.vehicles.map((v) => {
                const vst = STATUS_STYLE[v.status];
                return (
                  <div
                    key={v.vehicle_id}
                    className="rounded-lg bg-[#060d1a] border border-slate-800 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-100">{v.name}</span>
                      <span className={`shrink-0 px-2 py-0.5 rounded border text-xs font-bold ${vst.pill}`}>
                        {vst.short}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs text-sky-200/90 font-mono-num">
                      吃水線：{v.draft_display}
                    </div>
                    <div className="mt-1 text-xs text-slate-300 leading-relaxed">
                      {v.reasons.join('、')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>

    {/* 精簡版 24 小時潮位時段 */}
    {beach.hourly_slots && beach.hourly_slots.length > 0 && (
      <div className="pt-3 border-t border-slate-800">
        <div className="text-sm font-semibold text-slate-300 mb-2">
          今日逐 3 小時潮位與適宜度
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {beach.hourly_slots.map((slot) => {
            const sst = STATUS_STYLE[slot.overall_status];
            return (
              <div
                key={slot.time_label}
                className={`rounded-lg border px-2.5 py-2 text-center font-mono-num ${sst.pill}`}
              >
                <div className="text-xs font-bold">{slot.time_label}</div>
                <div className="text-xs mt-0.5">
                  潮位 {slot.tide_height_m >= 0 ? '+' : ''}
                  {slot.tide_height_m.toFixed(1)}m
                </div>
              </div>
            );
          })}
        </div>
      </div>
    )}
  </div>
);

export const AssessmentTable: React.FC<AssessmentTableProps> = ({
  beaches,
  selectedBeachId,
  expandedIds,
  onToggleExpand,
  onSelectBeach
}) => {
  return (
    <section className="rounded-xl border border-sky-500/25 bg-[#08101e]/95 shadow-[0_12px_36px_rgba(0,0,0,0.45)] overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#0b1526]">
        <div>
          <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
            各段海灘天候與載具登陸評估（由北向南）
          </h2>
          <p className="text-sm text-slate-300 mt-0.5">
            點選海灘可定位上方地圖，並展開查看各型載具圖示與吃水線高度。
          </p>
        </div>
      </div>

      {/* =========================================================
          手機／平板專用：大字卡片視圖（無須左右滑動，長輩也輕鬆看）
         ========================================================= */}
      <div className="block lg:hidden divide-y divide-slate-800">
        {beaches.map((b) => {
          const st = STATUS_STYLE[b.overall_status];
          const cw = CROSSWIND_STYLE[b.crosswind_impact];
          const isExpanded = expandedIds.has(b.beach_id);
          const isSelected = selectedBeachId === b.beach_id;

          return (
            <article
              key={b.beach_id}
              className={`p-4 border-l-4 ${st.borderLeft} ${
                isSelected ? 'bg-sky-500/10' : 'bg-[#08101e]'
              }`}
            >
              {/* 卡片頂部：海灘大名稱 + 大燈號 */}
              <div
                className="flex items-start justify-between gap-3 cursor-pointer"
                onClick={() => {
                  onSelectBeach(b);
                  onToggleExpand(b.beach_id);
                }}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-num text-sm font-bold text-sky-400">
                      {String(b.order).padStart(2, '0')}
                    </span>
                    <h3 className="text-lg font-black text-white">{b.short_name}</h3>
                  </div>
                  <div className="text-sm text-slate-400 mt-0.5">
                    {b.county}
                    {b.township}・{b.substrate_label}
                  </div>
                </div>
                <span className={`shrink-0 px-3 py-1 rounded-lg border text-sm font-bold ${st.pill}`}>
                  {st.label}
                </span>
              </div>

              {/* 4 格大字核心海氣象數據 */}
              <div className="mt-3.5 grid grid-cols-2 gap-2.5">
                <div className="rounded-lg bg-[#0d182b] border border-slate-800 p-3">
                  <div className="text-xs text-slate-400">當天天氣</div>
                  <div className="mt-1 flex items-center gap-2">
                    <WeatherIcon code={b.weather_code} hasLightning={b.has_lightning} className="w-7 h-7 shrink-0" />
                    <span className="text-base font-bold text-white leading-tight">{b.weather_label}</span>
                  </div>
                  {b.has_lightning && (
                    <div className="mt-1">
                      <LightningBadge active={b.has_lightning} />
                    </div>
                  )}
                </div>

                <div className="rounded-lg bg-[#0d182b] border border-slate-800 p-3">
                  <div className="text-xs text-slate-400">平均風速與側風</div>
                  <div className="mt-1 flex items-baseline gap-1 font-mono-num">
                    <span className="text-xl font-black text-white">{b.avg_wind_speed_ms}</span>
                    <span className="text-sm text-slate-300">m/s ({b.wind_dir_label})</span>
                  </div>
                  <span className={`mt-1 inline-block px-2 py-0.5 rounded border text-xs font-bold ${cw.badge}`}>
                    {cw.label}
                  </span>
                </div>

                <div className="rounded-lg bg-[#0d182b] border border-slate-800 p-3">
                  <div className="text-xs text-slate-400">浪高／海象</div>
                  <div className="mt-1 flex items-baseline gap-1 font-mono-num">
                    <span className="text-xl font-black text-cyan-300">{b.wave_height_m.toFixed(1)}</span>
                    <span className="text-sm text-slate-300">公尺</span>
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">{b.sea_state_label}</div>
                </div>

                <div className="rounded-lg bg-[#0d182b] border border-slate-800 p-3">
                  <div className="text-xs text-slate-400">潮汐與潮位</div>
                  <div className="mt-1 text-sm font-bold text-sky-200 font-mono-num">
                    {b.tide_level_range_m}
                  </div>
                  <div className="text-xs text-slate-300 font-mono-num mt-0.5 leading-snug">
                    {b.tide_summary.split('・')[0]}
                  </div>
                </div>
              </div>

              {/* 最佳登陸時間 + 綜合研判 */}
              <div className="mt-3 rounded-lg bg-[#0b1629] border border-slate-800 px-3.5 py-2.5 space-y-1.5">
                <div className="flex items-center gap-2 text-sm font-bold text-sky-300">
                  <Clock className="w-4 h-4 shrink-0" />
                  最佳登陸時間：<span className="font-mono-num text-white">{b.best_landing_window}</span>
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">{b.tactical_summary}</p>
              </div>

              {/* 載具類別大徽章 */}
              <div className="mt-3 flex flex-wrap gap-2">
                {b.category_assessments.map((cat) => {
                  const cst = STATUS_STYLE[cat.status];
                  return (
                    <span
                      key={cat.category_id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-sm font-semibold ${cst.pill}`}
                    >
                      <VehicleSilhouetteIcon iconKey={cat.icon} className="w-6 h-4 shrink-0" />
                      {cat.short_name}
                    </span>
                  );
                })}
              </div>

              {/* 展開／收合大按鈕 */}
              <button
                type="button"
                onClick={() => {
                  onSelectBeach(b);
                  onToggleExpand(b.beach_id);
                }}
                className="mt-3 w-full py-2.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-600 text-sm font-bold text-sky-200 flex items-center justify-center gap-1.5 cursor-pointer"
                data-export-ignore="true"
              >
                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                {isExpanded ? '收合載具明細' : '展開各型載具與吃水線明細'}
              </button>

              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-slate-800">
                  <ExpandedVehicleDetails beach={b} />
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* =========================================================
          桌機專用：精簡寬敞大字表格（7 欄清晰配置，字體放大不擠迫）
         ========================================================= */}
      <div className="hidden lg:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#0d192d] text-sm font-bold text-slate-300 border-b border-slate-700">
              <th className="py-3.5 px-4 w-[195px]">海岸區段</th>
              <th className="py-3.5 px-3 w-[155px]">天氣狀況</th>
              <th className="py-3.5 px-3 w-[170px]">風速・浪高・側風</th>
              <th className="py-3.5 px-3 w-[180px]">潮汐與潮位</th>
              <th className="py-3.5 px-3 w-[275px]">載具適宜度（點擊展開）</th>
              <th className="py-3.5 px-3 w-[150px]">最佳登陸時間</th>
              <th className="py-3.5 px-4 min-w-[220px]">綜合評估</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800 text-sm">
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
                        : 'hover:bg-slate-800/55 bg-[#08101e]/70'
                    }`}
                  >
                    {/* 1. 海岸區段 */}
                    <td className="py-4 px-4 align-top">
                      <div className="flex items-start gap-2">
                        <span className="mt-1 text-slate-400">
                          {isExpanded ? (
                            <ChevronDown className="w-5 h-5 text-sky-400" />
                          ) : (
                            <ChevronRight className="w-5 h-5" />
                          )}
                        </span>
                        <div>
                          <div className="text-base font-black text-white">
                            <span className="font-mono-num text-sky-400 mr-1.5">
                              {String(b.order).padStart(2, '0')}
                            </span>
                            {b.short_name}
                          </div>
                          <div className="text-xs text-slate-400 mt-1">
                            {b.county}
                            {b.township}
                          </div>
                          <div className="mt-1.5 inline-block text-xs px-2 py-0.5 rounded bg-slate-800 text-slate-200 border border-slate-700">
                            {b.substrate_label}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* 2. 天氣狀況 */}
                    <td className="py-4 px-3 align-top">
                      <div className="flex items-center gap-2.5">
                        <WeatherIcon code={b.weather_code} hasLightning={b.has_lightning} className="w-8 h-8 shrink-0" />
                        <div>
                          <div className="text-base font-bold text-white leading-snug">{b.weather_label}</div>
                          <div className="mt-1 text-xs text-slate-300 font-mono-num">
                            能見度 {b.visibility_km}km
                          </div>
                          <LightningBadge active={b.has_lightning} />
                        </div>
                      </div>
                    </td>

                    {/* 3. 風速・浪高・側風 */}
                    <td className="py-4 px-3 align-top space-y-1.5">
                      <div className="flex items-center gap-1.5 font-mono-num">
                        <Wind className="w-4 h-4 text-sky-400 shrink-0" />
                        <span className="text-base font-bold text-white">{b.avg_wind_speed_ms} m/s</span>
                        <Navigation
                          className="w-3.5 h-3.5 text-sky-300 shrink-0"
                          style={{ transform: `rotate(${(b.wind_dir_deg + 180) % 360}deg)` }}
                        />
                        <span className="text-xs text-slate-300">{b.wind_dir_label}</span>
                      </div>
                      <div className="flex items-center gap-1.5 font-mono-num">
                        <Waves className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span className="text-base font-bold text-cyan-200">{b.wave_height_m.toFixed(1)} m</span>
                        <span className="text-xs text-slate-400">{b.sea_state_label.split(' ')[0]}</span>
                      </div>
                      <span className={`inline-block px-2 py-0.5 rounded border text-xs font-bold ${cw.badge}`}>
                        {cw.label} ({b.crosswind_ms}m/s)
                      </span>
                    </td>

                    {/* 4. 潮汐與潮位 */}
                    <td className="py-4 px-3 align-top font-mono-num space-y-1">
                      <div className="text-sm font-bold text-white">{b.tide_level_range_m}</div>
                      {b.tide_summary.split('・').map((part, idx) => (
                        <div key={idx} className={idx === 0 ? 'text-xs text-sky-300' : 'text-xs text-slate-400'}>
                          {part}
                        </div>
                      ))}
                    </td>

                    {/* 5. 載具類型（依類別彙整，點擊展開） */}
                    <td className="py-4 px-3 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        {b.category_assessments.map((cat) => {
                          const cst = STATUS_STYLE[cat.status];
                          return (
                            <span
                              key={cat.category_id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${cst.pill}`}
                            >
                              <VehicleSilhouetteIcon iconKey={cat.icon} className="w-5 h-4 shrink-0" />
                              {cat.short_name}
                            </span>
                          );
                        })}
                      </div>
                      <div className="mt-2 text-xs text-sky-300/80">
                        {isExpanded ? '▼ 已展開型號與吃水線' : '▶ 點擊展開型號與吃水線'}
                      </div>
                    </td>

                    {/* 6. 最佳登陸時間 */}
                    <td className="py-4 px-3 align-top">
                      <div className="inline-flex items-start gap-1.5 font-mono-num text-sm font-bold text-sky-200">
                        <Clock className="w-4 h-4 text-sky-400 mt-0.5 shrink-0" />
                        <span>{b.best_landing_window}</span>
                      </div>
                    </td>

                    {/* 7. 綜合評估 */}
                    <td className="py-4 px-4 align-top">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className={`w-3 h-3 rounded-full ${st.dot}`} />
                        <span className={`px-2.5 py-0.5 rounded-md border text-sm font-bold ${st.pill}`}>
                          {st.label}
                        </span>
                      </div>
                      <p className="text-sm text-slate-200 leading-relaxed">{b.tactical_summary}</p>
                    </td>
                  </tr>

                  {isExpanded && (
                    <tr className="bg-[#050b16] border-l-4 border-l-sky-500/60">
                      <td colSpan={7} className="px-5 py-4">
                        <ExpandedVehicleDetails beach={b} />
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
