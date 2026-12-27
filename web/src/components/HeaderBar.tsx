import React from 'react';
import {
  Camera,
  Check,
  Copy,
  Info,
  Map as MapIcon,
  Radar,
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

/**
 * 16:9 單排高密度戰情頂部列（大幅釋放垂直高度，避免下方地圖與情報面板被裁切）
 */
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
      <div className="max-w-[1680px] mx-auto px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        {/* 左側：精簡大字標題＋日期 */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="p-1.5 rounded-lg bg-sky-500/15 border border-sky-400/35 text-sky-400 shrink-0">
            <Radar className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h1 className="text-balance text-sm sm:text-lg lg:text-xl font-black tracking-wide text-white leading-tight">
                <span className="sm:hidden">鹽港溪—東澳南溪・登陸評估</span>
                <span className="hidden sm:inline">新竹鹽港溪—宜蘭東澳南溪・登陸天候評估</span>
              </h1>
              <span className="text-xs sm:text-sm font-mono-num text-sky-300 font-bold">
                {activeDateLabel}
              </span>
              {isMock ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-xs font-bold">
                  模擬
                </span>
              ) : (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/35 text-sky-200 text-xs font-bold">
                  ●即時
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 中央：今日 / 3日 / 7日 ＋ 互動 / 總表 單排切換 */}
        <div className="flex flex-wrap items-center gap-1.5" data-export-ignore="true">
          <div className="inline-flex items-center rounded-lg bg-[#0d1729] p-0.5 border border-slate-700/80">
            {(
              [
                { id: 'today', label: '今日' },
                { id: '7d', label: '未來7日' }
              ] as const
            ).map((tab) => {
              const active = timeRange === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onChangeTimeRange(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
                    active ? 'bg-sky-500 text-slate-950' : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center rounded-lg bg-[#0d1729] p-0.5 border border-slate-700/80">
            <button
              type="button"
              onClick={() => onChangeViewMode('interactive')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
                viewMode === 'interactive' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5 text-sky-400" />
              互動
            </button>
            <button
              type="button"
              onClick={() => onChangeViewMode('table')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
                viewMode === 'table' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5 text-sky-400" />
              總表
            </button>
          </div>
        </div>

        {/* 右側：三色統計膠囊 + 操作按鈕 */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#0d1729] border border-slate-700/90 text-xs sm:text-sm" title="紅：適宜登陸 / 黃：勉可登陸 / 藍：不宜登陸">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
              <strong className="font-mono-num text-red-300 text-sm sm:text-base">{counts.blue}</strong>
            </span>
            <span className="text-slate-700">/</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400" />
              <strong className="font-mono-num text-yellow-300 text-sm sm:text-base">{counts.yellow}</strong>
            </span>
            <span className="text-slate-700">/</span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
              <strong className="font-mono-num text-blue-300 text-sm sm:text-base">{counts.red}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5" data-export-ignore="true">
            <button
              type="button"
              onClick={onCopyBrief}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600/80 transition cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-400" />}
              {copied ? '已複製' : '複製'}
            </button>

            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600/80 transition cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-sky-400" />
              標準
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={onExportPng}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-bold bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 transition cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              {isExporting ? '合成中' : '存圖'}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
