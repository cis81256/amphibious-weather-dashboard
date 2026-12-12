import React from 'react';
import {
  Camera,
  Check,
  Copy,
  Info,
  Map as MapIcon,
  Radar,
  RefreshCw,
  Table2
} from 'lucide-react';
import type { DailySnapshot, TimeRangeMode, ViewMode } from '../types';

interface HeaderBarProps {
  snapshot: DailySnapshot;
  activeDateLabel: string;
  counts: { blue: number; yellow: number; red: number };
  timeRange: TimeRangeMode;
  viewMode: ViewMode;
  isExporting: boolean;
  copied: boolean;
  onChangeTimeRange: (mode: TimeRangeMode) => void;
  onChangeViewMode: (mode: ViewMode) => void;
  onCopyBrief: () => void;
  onExportPng: () => void;
  onOpenRules: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  snapshot,
  activeDateLabel,
  counts,
  timeRange,
  viewMode,
  isExporting,
  copied,
  onChangeTimeRange,
  onChangeViewMode,
  onCopyBrief,
  onExportPng,
  onOpenRules
}) => {
  const isMock = snapshot.data_source.includes('mock');

  return (
    <header className="border-b border-sky-500/25 bg-[#08101e]/95 backdrop-blur-md w-full max-w-full overflow-hidden">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-5 py-3 space-y-3">
        {/* 第一排：放大主標題 + 自動換行控制列（零溢出） */}
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-400 shrink-0">
              <Radar className="w-6 h-6 sm:w-7 sm:h-7" />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-balance text-xl sm:text-2xl lg:text-3xl font-black tracking-wide text-white leading-snug break-words">
                桃園—新竹海岸・天氣對敵登陸影響評估
              </h1>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm sm:text-base text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <RefreshCw className="w-4 h-4 text-sky-400 shrink-0" />
                  <strong className="text-white font-mono-num">{activeDateLabel}</strong>
                </span>
                <span className="text-slate-400 text-sm">
                  更新 <strong className="text-slate-200 font-mono-num">{snapshot.generated_display}</strong>
                </span>
                {isMock ? (
                  <span className="px-2.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-sm font-bold">
                    模擬推演
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-200 text-sm font-bold">
                    ● 氣象署即時
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* 三色統計膠囊（放大清晰） */}
            <div className="inline-flex flex-wrap items-center gap-3 px-3.5 py-2 rounded-xl bg-[#0d1729] border border-slate-700/90 text-sm sm:text-base">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
                <span className="text-slate-200">適合</span>
                <strong className="font-mono-num text-emerald-300 text-lg">{counts.blue}</strong>
              </div>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-yellow-400 shadow-[0_0_6px_#facc15]" />
                <span className="text-slate-200">勉強</span>
                <strong className="font-mono-num text-yellow-300 text-lg">{counts.yellow}</strong>
              </div>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-red-400 shadow-[0_0_6px_#f87171]" />
                <span className="text-slate-200">不宜</span>
                <strong className="font-mono-num text-red-300 text-lg">{counts.red}</strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2" data-export-ignore="true">
              <button
                type="button"
                onClick={onCopyBrief}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm sm:text-base font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600/80 transition cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-sky-400" />}
                {copied ? '已複製' : '複製簡報'}
              </button>

              <button
                type="button"
                onClick={onOpenRules}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm sm:text-base font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600/80 transition cursor-pointer"
              >
                <Info className="w-4 h-4 text-sky-400" />
                標準
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={onExportPng}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm sm:text-base font-bold bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 shadow-[0_0_14px_rgba(14,165,233,0.3)] transition cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                {isExporting ? '合成中...' : '存成圖片'}
              </button>
            </div>
          </div>
        </div>

        {/* 第二排：時間維度切換（今日 / 未來 3 日 / 未來 7 日）＋ 視圖模式切換 */}
        <div
          className="pt-2.5 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2.5"
          data-export-ignore="true"
        >
          <div className="inline-flex flex-wrap items-center rounded-xl bg-[#0d1729] p-1 border border-slate-700/80 gap-1">
            {(
              [
                { id: 'today', label: '今日即時' },
                { id: '3d', label: '未來 3 日' },
                { id: '7d', label: '未來 7 日' }
              ] as const
            ).map((tab) => {
              const active = timeRange === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTimeRange(tab.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-sm sm:text-base font-bold transition cursor-pointer ${
                    active ? 'bg-sky-500 text-slate-950 shadow' : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex flex-wrap items-center rounded-xl bg-[#0d1729] p-1 border border-slate-700/80 gap-1">
            <button
              type="button"
              onClick={() => onChangeViewMode('interactive')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm sm:text-base font-bold transition cursor-pointer ${
                viewMode === 'interactive' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="w-4 h-4 text-sky-400" />
              互動態勢
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm sm:text-base font-bold transition cursor-pointer ${
                viewMode === 'table' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Table2 className="w-4 h-4 text-sky-400" />
              8 段總表
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
