import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FastForward,
  Navigation,
  Terminal,
  Waves,
  Wind,
  X
} from 'lucide-react';
import type { BeachAssessment, StatusLevel } from '../types';
import { LightningBadge, VehicleSilhouetteIcon, WeatherIcon } from './TacticalIcons';
import { TideCurveChart } from './TideCurveChart';

interface TypewriterIntelPanelProps {
  beach: BeachAssessment;
  dayLabel: string;
  activeSlotIndex: number | null;
  totalBeaches: number;
  onClose: () => void;
  onStepBeach: (delta: -1 | 1) => void;
  onCopyBrief: () => void;
  copied: boolean;
}

const STATUS_META: Record<StatusLevel, { label: string; short: string; badge: string; text: string }> = {
  blue: {
    label: '適合登陸',
    short: '適合',
    badge: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/55',
    text: 'text-emerald-300'
  },
  yellow: {
    label: '勉強可以',
    short: '勉強',
    badge: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/55',
    text: 'text-yellow-300'
  },
  red: {
    label: '不適合登陸',
    short: '不宜',
    badge: 'bg-red-500/20 text-red-200 border-red-400/55',
    text: 'text-red-300'
  }
};

export const TypewriterIntelPanel: React.FC<TypewriterIntelPanelProps> = ({
  beach,
  dayLabel,
  activeSlotIndex,
  totalBeaches,
  onClose,
  onStepBeach,
  onCopyBrief,
  copied
}) => {
  const st = STATUS_META[beach.overall_status];

  const intelLines = useMemo(() => {
    const cwZh =
      beach.crosswind_impact === 'none'
        ? '無明顯側風'
        : beach.crosswind_impact === 'moderate'
          ? '中度側風'
          : '強側風威脅';
    return [
      `[目標] ${String(beach.order).padStart(2, '0')} ${beach.beach_name}（${beach.county}${beach.township}）`,
      `[地形] 底質：${beach.substrate_label}｜${beach.center.lat.toFixed(4)}°N, ${beach.center.lng.toFixed(4)}°E`,
      `[氣象] ${beach.weather_label}｜能見度 ${beach.visibility_km}km｜風速 ${beach.avg_wind_speed_ms}m/s (${beach.wind_dir_label})｜側風 ${beach.crosswind_ms}m/s（${cwZh}）`,
      `[海象] 有效浪高 ${beach.wave_height_m.toFixed(2)}m（${beach.sea_state_label}）｜雷擊：${beach.has_lightning ? '⚠ 有雷擊警報' : '無'}`,
      `[時窗] 最佳登陸：${beach.best_landing_window}｜潮位 ${beach.tide_level_range_m}`,
      `[研判] ${st.label} — ${beach.tactical_summary}`
    ];
  }, [beach, st.label]);

  const totalChars = useMemo(() => intelLines.reduce((acc, l) => acc + l.length, 0), [intelLines]);
  const [typedCount, setTypedCount] = useState(0);
  const isFinished = typedCount >= totalChars;

  useEffect(() => {
    setTypedCount(0);
  }, [beach.beach_id, dayLabel]);

  useEffect(() => {
    if (typedCount >= totalChars) return;
    const timer = window.setTimeout(() => {
      setTypedCount((prev) => Math.min(totalChars, prev + 4));
    }, 18);
    return () => window.clearTimeout(timer);
  }, [typedCount, totalChars]);

  const renderedLines = useMemo(() => {
    let remaining = typedCount;
    return intelLines.map((line) => {
      if (remaining <= 0) return '';
      const slice = line.slice(0, remaining);
      remaining -= line.length;
      return slice;
    });
  }, [intelLines, typedCount]);

  const showMetrics = typedCount >= intelLines[0].length + intelLines[1].length;
  const showTide = typedCount >= Math.floor(totalChars * 0.6);
  const showVehicles = typedCount >= Math.floor(totalChars * 0.82);

  return (
    <aside className="rounded-xl border border-sky-500/35 bg-[#07101f]/96 shadow-[0_12px_40px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden w-full max-w-full min-w-0">
      {/* 終端標題列（大字 + 自動換行防溢出） */}
      <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1629] flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Terminal className="w-5 h-5 text-sky-400 shrink-0" />
          <span className="text-lg sm:text-xl font-black text-white break-words">
            {String(beach.order).padStart(2, '0')} {beach.short_name}・情報解碼
          </span>
          <span className={`shrink-0 px-2.5 py-0.5 rounded-lg border text-sm font-bold ${st.badge}`}>
            {st.label}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2" data-export-ignore="true">
          {!isFinished && (
            <button
              type="button"
              onClick={() => setTypedCount(totalChars)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/40 cursor-pointer"
            >
              <FastForward className="w-4 h-4" />
              立即全顯
            </button>
          )}

          <button
            type="button"
            onClick={onCopyBrief}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-sky-400" />}
            {copied ? '已複製' : '複製簡報'}
          </button>

          <div className="inline-flex items-center rounded-lg border border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() => onStepBeach(-1)}
              title="上一段海岸"
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="px-2.5 text-sm font-mono-num text-slate-300 bg-slate-900">
              {beach.order}/{totalBeaches}
            </span>
            <button
              type="button"
              onClick={() => onStepBeach(1)}
              title="下一段海岸"
              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="返回全幅地圖"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-red-500/25 text-slate-200 hover:text-red-200 border border-slate-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* 內容區（150% 大字體，零橫向溢出） */}
      <div className="p-4 space-y-4 overflow-y-auto max-h-[78vh] lg:max-h-[720px] min-w-0">
        {/* 1. 打字機逐行解碼終端 */}
        <div
          onClick={() => !isFinished && setTypedCount(totalChars)}
          className="rounded-xl border border-sky-500/30 bg-[#040914] p-4 font-mono-num text-base sm:text-lg leading-relaxed space-y-2 cursor-pointer break-words"
          title={isFinished ? undefined : '點擊立即顯示全部內容'}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-400 border-b border-slate-800/80 pb-2 mb-2">
            <span>INTEL STREAM // {dayLabel}</span>
            <span>{isFinished ? '解碼完成' : '即時解碼中...'}</span>
          </div>
          {(() => {
            let lastActiveIdx = -1;
            for (let i = renderedLines.length - 1; i >= 0; i--) {
              if (renderedLines[i].length > 0) {
                lastActiveIdx = i;
                break;
              }
            }
            return renderedLines.map((text, idx) => {
              if (!text) return null;
              const isVerdict = idx === intelLines.length - 1;
              const isCurrentTyping = !isFinished && idx === lastActiveIdx;
              return (
                <div
                  key={idx}
                  className={
                    isVerdict
                      ? `font-bold pt-1.5 ${st.text}`
                      : idx === 0
                        ? 'font-bold text-sky-300'
                        : 'text-slate-100'
                  }
                >
                  {text}
                  {isCurrentTyping && (
                    <span className="inline-block w-2.5 h-5 ml-1 bg-sky-400 animate-pulse align-middle" />
                  )}
                </div>
              );
            });
          })()}
        </div>

        {/* 2. 核心氣象海象大字數據卡 */}
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 transition-all duration-300 ${
            showMetrics ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
          }`}
        >
          <div className="rounded-xl border border-slate-800 bg-[#0b1528] p-3.5 min-w-0">
            <div className="text-sm text-slate-400">當天天氣</div>
            <div className="mt-1.5 flex items-center gap-2.5">
              <WeatherIcon code={beach.weather_code} hasLightning={beach.has_lightning} className="w-7 h-7 shrink-0" />
              <span className="text-lg font-bold text-white break-words">{beach.weather_label}</span>
            </div>
            <LightningBadge active={beach.has_lightning} />
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b1528] p-3.5 min-w-0">
            <div className="text-sm text-slate-400">平均風速／側風</div>
            <div className="mt-1.5 flex items-baseline gap-1.5 font-mono-num">
              <Wind className="w-5 h-5 text-sky-400 shrink-0 self-center" />
              <span className="text-2xl font-black text-white">{beach.avg_wind_speed_ms}</span>
              <span className="text-sm text-slate-300">m/s</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-200 font-mono-num">
              <Navigation
                className="w-4 h-4 text-sky-300 shrink-0"
                style={{ transform: `rotate(${(beach.wind_dir_deg + 180) % 360}deg)` }}
              />
              {beach.wind_dir_label}・側風 {beach.crosswind_ms}m/s
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b1528] p-3.5 min-w-0">
            <div className="text-sm text-slate-400">有效浪高</div>
            <div className="mt-1.5 flex items-baseline gap-1.5 font-mono-num">
              <Waves className="w-5 h-5 text-cyan-400 shrink-0 self-center" />
              <span className="text-2xl font-black text-cyan-200">{beach.wave_height_m.toFixed(2)}</span>
              <span className="text-sm text-slate-300">m</span>
            </div>
            <div className="mt-1 text-sm text-slate-300">{beach.sea_state_label}</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0b1528] p-3.5 min-w-0">
            <div className="text-sm text-slate-400">最佳登陸時窗</div>
            <div className="mt-1.5 flex items-start gap-1.5 text-base sm:text-lg font-bold text-sky-200 font-mono-num break-words">
              <Clock className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              <span>{beach.best_landing_window}</span>
            </div>
          </div>
        </div>

        {/* 3. 每日滿潮 ▲／乾潮 ▼ 24 小時潮位曲線圖 */}
        <div
          className={`transition-all duration-300 ${
            showTide ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
          }`}
        >
          <TideCurveChart
            tideSchedule={beach.tide_schedule}
            hourlySlots={beach.hourly_slots}
            activeSlotIndex={activeSlotIndex}
          />
        </div>

        {/* 4. 共軍 5 類 10 型載具大字明細 */}
        <div
          className={`space-y-2.5 transition-all duration-300 ${
            showVehicles ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
          }`}
        >
          <div className="text-base font-bold text-slate-200 tracking-wide">
            共軍兩棲載具適宜度明細（含吃水線與受限原因）
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {beach.category_assessments.map((cat) => {
              const cst = STATUS_META[cat.status];
              return (
                <div
                  key={cat.category_id}
                  className="rounded-xl border border-slate-800 bg-[#0b1528] p-3.5 space-y-2.5 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <VehicleSilhouetteIcon iconKey={cat.icon} className="w-7 h-5 text-sky-300 shrink-0" />
                      <span className="text-base font-bold text-white truncate">{cat.short_name}</span>
                    </div>
                    <span className={`shrink-0 px-2.5 py-0.5 rounded-md border text-sm font-bold ${cst.badge}`}>
                      {cst.short}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800/80">
                    {cat.vehicles.map((v) => {
                      const vst = STATUS_META[v.status];
                      return (
                        <div key={v.vehicle_id} className="py-2 first:pt-0 last:pb-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-base font-bold text-slate-100 break-words">{v.name}</span>
                            <span className={`shrink-0 px-2 py-0.5 rounded border text-xs sm:text-sm font-bold ${vst.badge}`}>
                              {vst.short}
                            </span>
                          </div>
                          <div className="text-sm font-mono-num text-sky-300">
                            吃水線：{v.draft_display}
                          </div>
                          <div className="text-sm text-slate-300 leading-relaxed break-words">
                            {v.reasons.join('・')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
