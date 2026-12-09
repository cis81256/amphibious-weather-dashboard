import React from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Info,
  Radar,
  RefreshCw
} from 'lucide-react';
import type { DailySnapshot } from '../types';

interface HeaderBarProps {
  snapshot: DailySnapshot;
  isExporting: boolean;
  allExpanded: boolean;
  onExportPng: () => void;
  onToggleExpandAll: () => void;
  onOpenRules: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  snapshot,
  isExporting,
  allExpanded,
  onExportPng,
  onToggleExpandAll,
  onOpenRules
}) => {
  const isMock = snapshot.data_source.includes('mock');

  return (
    <header className="border-b border-sky-500/25 bg-[#08101e]/95 backdrop-blur-md">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-3 sm:py-4 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5 sm:gap-4">
        {/* 左側：戰情標題與更新時間 */}
        <div className="flex items-start gap-2.5 sm:gap-3">
          <div className="mt-0.5 p-2 sm:p-2.5 rounded-lg sm:rounded-xl bg-sky-500/15 border border-sky-400/35 text-sky-400 shrink-0">
            <Radar className="w-5 h-5 sm:w-7 sm:h-7" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base sm:text-2xl lg:text-[26px] font-black tracking-wide text-white leading-snug">
              桃園—新竹海岸・天氣對敵登陸影響評估
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-base text-slate-300">
              <span className="inline-flex items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0" />
                <strong className="text-white font-mono-num">{snapshot.assessment_date}</strong>
              </span>
              <span className="text-slate-400 text-xs sm:text-sm">
                更新：<strong className="text-slate-200 font-mono-num">{snapshot.generated_display}</strong>
              </span>
              {isMock ? (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] sm:text-xs font-bold">
                  模擬推演
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[11px] sm:text-xs font-bold">
                  ● 氣象署即時
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 右側：三色統計 + 操作列 */}
        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-[#0d1729] border border-slate-700">
            <div className="flex items-center gap-1.5 text-xs sm:text-base">
              <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
              <span className="text-slate-300">適合</span>
              <strong className="font-mono-num text-sky-300 text-sm sm:text-lg">{snapshot.summary_counts.blue}</strong>
            </div>
            <span className="text-slate-700">|</span>
            <div className="flex items-center gap-1.5 text-xs sm:text-base">
              <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-yellow-400 shadow-[0_0_8px_#facc15]" />
              <span className="text-slate-300">勉強</span>
              <strong className="font-mono-num text-yellow-300 text-sm sm:text-lg">{snapshot.summary_counts.yellow}</strong>
            </div>
            <span className="text-slate-700">|</span>
            <div className="flex items-center gap-1.5 text-xs sm:text-base">
              <span className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full bg-red-400 shadow-[0_0_8px_#f87171]" />
              <span className="text-slate-300">不宜</span>
              <strong className="font-mono-num text-red-300 text-sm sm:text-lg">{snapshot.summary_counts.red}</strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2" data-export-ignore="true">
            <button
              type="button"
              onClick={onToggleExpandAll}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 transition cursor-pointer"
            >
              {allExpanded ? <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <ChevronDown className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
              {allExpanded ? '收合' : '展開載具'}
            </button>

            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1 px-2.5 sm:px-3.5 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 transition cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400" />
              標準
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={onExportPng}
              className="inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-bold bg-sky-400 hover:bg-sky-300 disabled:opacity-60 text-slate-950 shadow-[0_0_14px_rgba(56,189,248,0.3)] transition cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              {isExporting ? '合成中...' : '存成圖片'}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
