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
  { id: 'lcac', label: '氣墊艇 LCAC' },
  { id: 'aav', label: '兩棲裝甲 AAV' },
  { id: 'lcu', label: '通用登陸艇' },
  { id: 'lst', label: '坦克登陸艦 LST' },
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

function timeToPercent(timeStr: string): number {
  const [hh, mm] = timeStr.split(':').map((n) => parseInt(n, 10));
  if (Number.isNaN(hh)) return 0;
  return Math.max(2, Math.min(98, ((hh + (mm || 0) / 60) / 24) * 100));
}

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
      className="rounded-xl border border-slate-800 bg-[#081121]/92 p-3 space-y-3"
      data-export-ignore="true"
    >
      {/* 第一排：載具濾鏡 + What-If 推演切換鈕 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-bold text-slate-400 mr-1">載具濾鏡：</span>
          {VEHICLE_FILTERS.map((vf) => {
            const active = vehicleFilter === vf.id;
            return (
              <button
                key={vf.id}
                type="button"
                onClick={() => onChangeVehicleFilter(vf.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                  active
                    ? 'bg-sky-500/25 border-sky-400 text-white shadow-[0_0_10px_rgba(56,189,248,0.25)]'
                    : 'bg-slate-900/70 border-slate-700/80 text-slate-300 hover:bg-slate-800'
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
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
            whatIf.enabled
              ? 'bg-amber-500/25 border-amber-400 text-amber-200'
              : whatIfOpen
                ? 'bg-slate-700 border-slate-500 text-white'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          {whatIf.enabled ? '⚡ What-If 推演中' : '氣象推演 (What-If)'}
        </button>
      </div>

      {/* 第二排：24 小時動態時間軸（含每日滿潮 ▲ / 乾潮 ▼ 標記點） */}
      <div className="pt-2.5 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTogglePlay}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/45 text-sky-200 cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? '暫停' : '動態推演'}
          </button>

          <button
            type="button"
            onClick={() => onChangeSlotIndex(null)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
              activeSlotIndex === null
                ? 'bg-slate-700 border-slate-500 text-white'
                : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            全日綜評
          </button>

          <span className="inline-flex items-center gap-1 text-xs font-mono-num text-sky-300 font-bold">
            <Clock className="w-3.5 h-3.5" />
            {activeSlotIndex === null ? '全日基準' : SLOT_LABELS[activeSlotIndex]}
          </span>
        </div>

        {/* 滑桿＋滿乾潮標記軌道 */}
        <div className="flex-1 relative pt-4 pb-1 px-1">
          {/* 滿潮 ▲ 與 乾潮 ▼ 精確時刻標籤（特別顯現於時間軸上） */}
          <div className="absolute top-0 left-1 right-1 h-4 pointer-events-none">
            {referenceTides.map((ev, idx) => {
              const pct = timeToPercent(ev.time);
              const isHigh = ev.type === 'high';
              return (
                <div
                  key={`${ev.type}-${idx}`}
                  style={{ left: `${pct}%` }}
                  className={`absolute -translate-x-1/2 text-[10px] font-mono-num font-bold whitespace-nowrap ${
                    isHigh ? 'text-cyan-300' : 'text-amber-300'
                  }`}
                >
                  {isHigh ? '▲' : '▼'}
                  {ev.time}
                </div>
              );
            })}
          </div>

          <input
            type="range"
            min={0}
            max={7}
            step={1}
            value={activeSlotIndex ?? 3}
            onChange={(e) => onChangeSlotIndex(Number(e.target.value))}
            className="w-full accent-sky-400 cursor-pointer h-2 rounded-lg bg-slate-800"
            aria-label="24小時推演時間滑桿"
          />
          <div className="flex justify-between text-[10px] font-mono-num text-slate-500 mt-0.5">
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
        <div className="pt-3 border-t border-amber-500/30 bg-amber-950/15 -mx-3 -mb-3 px-3 pb-3 rounded-b-xl space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-200">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatIf.enabled}
                  onChange={(e) => onChangeWhatIf({ ...whatIf, enabled: e.target.checked })}
                  className="accent-amber-400 w-4 h-4"
                />
                啟用假設氣象條件（即時重算地圖與載具燈號）
              </label>
            </div>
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              恢復真實氣象
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex justify-between font-mono-num">
                <span className="text-slate-300">假設風速</span>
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
                <span className="text-slate-300">假設浪高</span>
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
                <span className="text-slate-300">假設風向</span>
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
                className={`w-full py-2 px-3 rounded-lg border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                  whatIf.hasLightning
                    ? 'bg-red-500/25 border-red-400 text-red-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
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
