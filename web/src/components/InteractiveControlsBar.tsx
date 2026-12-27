import React from 'react';
import {
  Clock,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Zap
} from 'lucide-react';
import type { TideEvent, VehicleFilter, WhatIfConfig } from '../types';
import { windDirToLabel } from '../lib/clientEngine';

interface InteractiveControlsBarProps {
  vehicleFilter: VehicleFilter;
  onChangeVehicleFilter: (v: VehicleFilter) => void;
  activeSlotIndex: number | null;
  onChangeSlotIndex: (idx: number | null) => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  referenceTides: TideEvent[];
  whatIf: WhatIfConfig;
  whatIfOpen: boolean;
  onToggleWhatIfOpen: () => void;
  onChangeWhatIf: (next: WhatIfConfig) => void;
}

const VEHICLE_FILTERS: Array<{ id: VehicleFilter; label: string }> = [
  { id: 'all', label: '全載具' },
  { id: 'lcac', label: '氣墊艇' },
  { id: 'aav', label: '兩棲裝甲' },
  { id: 'lcu', label: '登陸艇' },
  { id: 'lst', label: '坦克艦' },
  { id: 'lpd_lhd', label: '大型兩棲艦' },
  { id: 'logistics_barge', label: '棧橋／滾裝' }
];

const SLOT_LABELS = [
  '00–03',
  '03–06',
  '06–09',
  '09–12',
  '12–15',
  '15–18',
  '18–21',
  '21–24'
];

/**
 * 16:9 單排緊湊互動控制條：整合載具濾鏡 + 24小時時間滑桿 + What-If 按鈕於單一列，
 * 節省超過 110px 垂直空間，讓下方地圖與情報終端完整落在 16:9 視窗內。
 */
export const InteractiveControlsBar: React.FC<InteractiveControlsBarProps> = ({
  vehicleFilter,
  onChangeVehicleFilter,
  activeSlotIndex,
  onChangeSlotIndex,
  isPlaying,
  onTogglePlay,
  referenceTides,
  whatIf,
  whatIfOpen,
  onToggleWhatIfOpen,
  onChangeWhatIf
}) => {
  return (
    <div
      className="app-widget rounded-xl border border-slate-800 bg-[#081121]/92 px-3 py-2 space-y-2"
      data-export-ignore="true"
    >
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2">
        {/* 左側：載具濾鏡（手機橫向滑動單列、桌機自動排列） */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap pb-0.5 sm:pb-0 min-w-0 w-full sm:w-auto">
          {VEHICLE_FILTERS.map((vf) => {
            const active = vehicleFilter === vf.id;
            return (
              <button
                key={vf.id}
                type="button"
                onClick={() => onChangeVehicleFilter(vf.id)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-sky-500/25 border-sky-400 text-white'
                    : 'bg-slate-900/70 border-slate-700/80 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {vf.label}
              </button>
            );
          })}
        </div>

        {/* 中央：24 小時緊湊滑桿（手機 100% 滿寬不超框） */}
        <div className="flex items-center gap-2 w-full sm:flex-1 sm:min-w-[240px] sm:max-w-[480px] min-w-0">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-bold bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-100 cursor-pointer shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? '停' : '播'}
          </button>

          <button
            type="button"
            onClick={() => onChangeSlotIndex(null)}
            className={`px-2 py-1 rounded-lg text-xs sm:text-sm font-semibold border cursor-pointer shrink-0 ${
              activeSlotIndex === null
                ? 'bg-slate-700 border-slate-500 text-white'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            全日
          </button>

          <input
            id="amphibious-timeline-slider"
            name="timelineSlot"
            type="range"
            min={0}
            max={7}
            step={1}
            value={activeSlotIndex ?? 3}
            onChange={(e) => onChangeSlotIndex(Number(e.target.value))}
            className="flex-1 min-w-[90px] accent-sky-400 cursor-pointer h-2 rounded-lg bg-slate-800"
            aria-label="24小時推演時間滑桿"
          />

          <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-mono-num text-sky-300 font-bold shrink-0">
            <Clock className="w-3.5 h-3.5" />
            {activeSlotIndex === null ? '全日' : `${SLOT_LABELS[activeSlotIndex]}時`}
          </span>
        </div>

        {/* 右側：今日滿/乾潮速覽 + What-If 推演鈕 */}
        <div className="flex flex-wrap items-center gap-1.5">
          {referenceTides.slice(0, 2).map((ev, idx) => {
            const isHigh = ev.type === 'high';
            return (
              <span
                key={`${ev.type}-${idx}`}
                className={`hidden 2xl:inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-mono-num font-bold border ${
                  isHigh
                    ? 'bg-cyan-500/15 border-cyan-400/40 text-cyan-200'
                    : 'bg-amber-500/15 border-amber-400/40 text-amber-200'
                }`}
              >
                {isHigh ? '▲滿' : '▼乾'} {ev.time}
              </span>
            );
          })}

          <button
            type="button"
            onClick={onToggleWhatIfOpen}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs sm:text-sm font-bold border transition cursor-pointer ${
              whatIf.enabled
                ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                : whatIfOpen
                  ? 'bg-slate-700 border-slate-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            {whatIf.enabled ? '⚡推演中' : '氣象推演'}
          </button>
        </div>
      </div>

      {/* 可展開：What-If 氣象假設推演滑桿 */}
      {whatIfOpen && (
        <div className="pt-2.5 border-t border-amber-500/30 bg-amber-950/15 -mx-3 -mb-2 px-3 pb-2.5 rounded-b-xl space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-sm font-bold text-amber-200 cursor-pointer">
              <input
                type="checkbox"
                checked={whatIf.enabled}
                onChange={(e) => onChangeWhatIf({ ...whatIf, enabled: e.target.checked })}
                className="accent-amber-400 w-4 h-4"
              />
              啟用假設氣象條件（即時重算地圖與載具）
            </label>
            <button
              type="button"
              onClick={() =>
                onChangeWhatIf({
                  enabled: false,
                  windSpeedMs: 8.0,
                  waveHeightM: 1.2,
                  windDirDeg: 45,
                  hasLightning: false
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              恢復真實
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
            <div className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-200">風速</span>
                <strong className="text-amber-300">{whatIf.windSpeedMs.toFixed(1)} m/s</strong>
              </div>
              <input
                type="range"
                min={2}
                max={22}
                step={0.5}
                value={whatIf.windSpeedMs}
                onChange={(e) =>
                  onChangeWhatIf({ ...whatIf, enabled: true, windSpeedMs: Number(e.target.value) })
                }
                className="w-full accent-amber-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-200">浪高</span>
                <strong className="text-cyan-300">{whatIf.waveHeightM.toFixed(1)} m</strong>
              </div>
              <input
                type="range"
                min={0.3}
                max={3.5}
                step={0.1}
                value={whatIf.waveHeightM}
                onChange={(e) =>
                  onChangeWhatIf({ ...whatIf, enabled: true, waveHeightM: Number(e.target.value) })
                }
                className="w-full accent-cyan-400 cursor-pointer"
              />
            </div>

            <div className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-200">風向</span>
                <strong className="text-sky-300">
                  {whatIf.windDirDeg}° ({windDirToLabel(whatIf.windDirDeg)})
                </strong>
              </div>
              <input
                type="range"
                min={0}
                max={345}
                step={15}
                value={whatIf.windDirDeg}
                onChange={(e) =>
                  onChangeWhatIf({ ...whatIf, enabled: true, windDirDeg: Number(e.target.value) })
                }
                className="w-full accent-sky-400 cursor-pointer"
              />
            </div>

            <div className="flex items-center">
              <button
                type="button"
                onClick={() =>
                  onChangeWhatIf({ ...whatIf, enabled: true, hasLightning: !whatIf.hasLightning })
                }
                className={`w-full py-1.5 px-3 rounded-lg border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  whatIf.hasLightning
                    ? 'bg-red-500/25 border-red-400 text-red-200'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Zap className="w-4 h-4" />
                雷擊：{whatIf.hasLightning ? '開啟' : '無'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
