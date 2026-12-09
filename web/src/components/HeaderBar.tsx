import React from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Info,
  Radar,
  RefreshCw,
  ShieldAlert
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
    <header className="border-b border-sky-500/20 bg-[#08101e]/90 backdrop-blur-md">
      <div className="max-w-[1680px] mx-auto px-4 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* 左側：戰情標題與更新資訊 */}
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 p-2.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-400 shadow-[0_0_20px_rgba(56,189,248,0.18)]">
            <Radar className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-black tracking-wide text-slate-100">
                桃園—新竹海岸｜天氣對敵登陸影響評估系統
              </h1>
              <span className="text-[11px] font-mono-num uppercase tracking-wider px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-400/30">
                竹圍漁港 ⇄ 新豐紅毛港
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                評估日期：<strong className="text-slate-200 font-mono-num">{snapshot.assessment_date}</strong>
              </span>
              <span>
                更新時間：<strong className="text-slate-200 font-mono-num">{snapshot.generated_display}</strong>
              </span>
              <span className="text-slate-500">({snapshot.schedule_label})</span>
              {isMock ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-amber-300">
                  <ShieldAlert className="w-3 h-3" />
                  模擬推演模式（尚未填入 CWA API 金鑰）
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                  ● 中央氣象署即時資料
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 右側：三色摘要計數 + 操作按鈕 */}
        <div className="flex flex-wrap items-center gap-3">
          {/* 摘要燈號統計 */}
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0d1729] border border-slate-700/70">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
              <span className="text-slate-400">適合</span>
              <strong className="font-mono-num text-sky-300 text-sm">{snapshot.summary_counts.blue}</strong>
            </div>
            <span className="text-slate-700">|</span>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-yellow-400 shadow-[0_0_8px_#facc15]" />
              <span className="text-slate-400">勉強</span>
              <strong className="font-mono-num text-yellow-300 text-sm">{snapshot.summary_counts.yellow}</strong>
            </div>
            <span className="text-slate-700">|</span>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400 shadow-[0_0_8px_#f87171]" />
              <span className="text-slate-400">不適合</span>
              <strong className="font-mono-num text-red-300 text-sm">{snapshot.summary_counts.red}</strong>
            </div>
          </div>

          {/* 控制按鈕（匯出圖片時自動隱藏） */}
          <div className="flex items-center gap-2" data-export-ignore="true">
            <button
              type="button"
              onClick={onToggleExpandAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-600/70 transition cursor-pointer"
            >
              {allExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              {allExpanded ? '收合全部載具' : '展開全部載具'}
            </button>

            <button
              type="button"
              onClick={onOpenRules}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-600/70 transition cursor-pointer"
            >
              <Info className="w-4 h-4 text-sky-400" />
              判斷標準
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={onExportPng}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 shadow-[0_0_16px_rgba(56,189,248,0.35)] transition cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              {isExporting ? '正在合成高解析度圖片...' : '另存為圖片 (PNG)'}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
