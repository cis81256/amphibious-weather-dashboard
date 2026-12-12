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
  { id: 'all', label: '全載具綜合' },
  { id: 'lcac', label: '氣墊艇' },
  { id: 'aav', label: '兩棲裝甲' },
  { id: 'lcu', label: '通用登陸艇' },
  { id: 'lst', label: '坦克登陸艦' },
  { id: 'lpd_lhd', label: '兩棲母艦' }
];

const SLOT_LABELS = [
  '00:00–03:00',
  '03:00–06:00',
  '06:00–09:00',
  '09:00–12:00',
  '12:00–15:00',
  '15:00–18:00',
  '18:00–21:00',
  '21:00–24:00'
];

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
      className="rounded-xl border border-slate-800 bg-[#081121]/92 p-3.5 space-y-3.5 w-full max-w-full overflow-hidden"
      data-export-ignore="true"
    >
      {/* 第一排：載具濾鏡 + What-If 推演切換鈕 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="text-sm sm:text-base font-bold text-slate-300">載具濾鏡：</span>
          {VEHICLE_FILTERS.map((vf) => {
            const active = vehicleFilter === vf.id;
            return (
              <button
                key={vf.id}
                type="button"
                onClick={() => onChangeVehicleFilter(vf.id)}
                className={`px-3 py-1.5 rounded-lg text-sm sm:text-base font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-sky-500/25 border-sky-400 text-white shadow-[0_0_10px_rgba(56,189,248,0.25)]'
                    : 'bg-slate-900/70 border-slate-700/80 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {vf.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onToggleWhatIfOpen}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm sm:text-base font-bold border transition cursor-pointer ${
            whatIf.enabled
              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
              : whatIfOpen
                ? 'bg-slate-700 border-slate-500 text-white'
                : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-4 h-4" />
          {whatIf.enabled ? '⚡ 推演中' : '氣象推演'}
        </button>
      </div>

      {/* 第二排：24 小時動態時間軸 + 滿潮/乾潮大字標記（改採自動換行膠囊，零重疊零溢出） */}
      <div className="pt-3 border-t border-slate-800/80 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm sm:text-base font-bold bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-100 cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {isPlaying ? '暫停' : '動態播放'}
            </button>

            <button
              type="button"
              onClick={() => onChangeSlotIndex(null)}
              className={`px-3 py-1.5 rounded-lg text-sm sm:text-base font-semibold border cursor-pointer ${
                activeSlotIndex === null
                  ? 'bg-slate-700 border-slate-500 text-white'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              全日綜評
            </button>

            <span className="inline-flex items-center gap-1.5 text-sm sm:text-base font-mono-num text-sky-300 font-bold">
              <Clock className="w-4 h-4 shrink-0" />
              {activeSlotIndex === null ? '全日基準' : SLOT_LABELS[activeSlotIndex]}
            </span>
          </div>

          {/* 滿潮 ▲ / 乾潮 ▼ 醒目標記列 */}
          {referenceTides.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {referenceTides.map((ev, idx) => {
                const isHigh = ev.type === 'high';
                return (
                  <span
                    key={`${ev.type}-${idx}`}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs sm:text-sm font-mono-num font-bold border ${
                      isHigh
                        ? 'bg-cyan-500/15 border-cyan-400/45 text-cyan-200'
                        : 'bg-amber-500/15 border-amber-400/45 text-amber-200'
                    }`}
                  >
                    {isHigh ? '▲滿潮' : '▼乾潮'} {ev.time}
                  </span>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-1">
          <input
            type="range"
            min={0}
            max={7}
            step={1}
            value={activeSlotIndex ?? 3}
            onChange={(e) => onChangeSlotIndex(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer h-2.5 rounded-lg bg-slate-800"
            aria-label="24小時推演時間滑桿"
          />
          <div className="flex justify-between text-xs sm:text-sm font-mono-num text-slate-400 mt-1">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>
        </div>
      </div>

      {/* 第三排（可展開）：What-If 氣象假設推演滑桿 */}
      {whatIfOpen && (
        <div className="pt-3.5 border-t border-amber-500/30 bg-amber-950/15 -mx-3.5 -mb-3.5 px-3.5 pb-3.5 rounded-b-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-sm sm:text-base font-bold text-amber-200 cursor-pointer">
              <input
                type="checkbox"
                checked={whatIf.enabled}
                onChange={(e) => onChangeWhatIf({ ...whatIf, enabled: e.target.checked })}
                className="accent-amber-400 w-5 h-5"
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
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              恢復真實氣象
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm sm:text-base">
            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-200">假設風速</span>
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

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-200">假設浪高</span>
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

            <div className="space-y-1.5">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-200">假設風向</span>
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
                className={`w-full py-2.5 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  whatIf.hasLightning
                    ? 'bg-red-500/25 border-red-400 text-red-200'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Zap className="w-4 h-4" />
                雷擊警報：{whatIf.hasLightning ? '已開啟' : '無'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
