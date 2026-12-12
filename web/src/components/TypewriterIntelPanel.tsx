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

  // 構建逐行打字機解碼簡報內容
  const intelLines = useMemo(() => {
    const cwZh =
      beach.crosswind_impact === 'none'
        ? '無明顯側風影響'
        : beach.crosswind_impact === 'moderate'
          ? '中度側風干擾'
          : '顯著強側風威脅';
    return [
      `[TARGET] 區段 ${String(beach.order).padStart(2, '0')}｜${beach.beach_name}（${beach.county}${beach.township}）`,
      `[TERRAIN] 海岸底質：${beach.substrate_label}｜座標 ${beach.center.lat.toFixed(4)}°N, ${beach.center.lng.toFixed(4)}°E`,
      `[METOC] 天氣 ${beach.weather_label}｜能見度 ${beach.visibility_km}km｜平均風 ${beach.avg_wind_speed_ms}m/s (${beach.wind_dir_label})｜側風 ${beach.crosswind_ms}m/s（${cwZh}）`,
      `[SEA-STATE] 有效浪高 ${beach.wave_height_m.toFixed(2)}m（${beach.sea_state_label}）｜雷擊：${beach.has_lightning ? '⚠ 有雷擊警報' : '無'}`,
      `[WINDOW] 最佳登陸時窗：${beach.best_landing_window}｜潮位範圍 ${beach.tide_level_range_m}`,
      `[VERDICT] 綜合研判：${st.label} — ${beach.tactical_summary}`
    ];
  }, [beach, st.label]);

  const totalChars = useMemo(() => intelLines.reduce((acc, l) => acc + l.length, 0), [intelLines]);
  const [typedCount, setTypedCount] = useState(0);
  const isFinished = typedCount >= totalChars;

  // 切換不同海灘或日期時重播打字機動畫
  useEffect(() => {
    setTypedCount(0);
  }, [beach.beach_id, dayLabel]);

  useEffect(() => {
    if (typedCount >= totalChars) return;
    const timer = window.setTimeout(() => {
      // 每次推進 3–4 字元，兼顧打字機節奏感與情報快速閱讀
      setTypedCount((prev) => Math.min(totalChars, prev + 4));
    }, 18);
    return () => window.clearTimeout(timer);
  }, [typedCount, totalChars]);

  // 依據 typedCount 切出目前已打出的各行文字
  const renderedLines = useMemo(() => {
    let remaining = typedCount;
    return intelLines.map((line) => {
      if (remaining <= 0) return '';
      const slice = line.slice(0, remaining);
      remaining -= line.length;
      return slice;
    });
  }, [intelLines, typedCount]);

  // 控制下方模組隨打字機進度依序浮現
  const showMetrics = typedCount >= intelLines[0].length + intelLines[1].length;
  const showTide = typedCount >= Math.floor(totalChars * 0.6);
  const showVehicles = typedCount >= Math.floor(totalChars * 0.82);

  return (
    <aside className="rounded-xl border border-sky-500/35 bg-[#07101f]/96 shadow-[0_12px_40px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden">
      {/* 終端標題列 */}
      <div className="px-4 py-3 border-b border-slate-800 bg-[#0b1629] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-sm sm:text-base font-black text-white truncate">
            {String(beach.order).padStart(2, '0')} {beach.short_name}・即時情報解碼
          </span>
          <span className={`shrink-0 px-2 py-0.5 rounded border text-xs font-bold ${st.badge}`}>
            {st.label}
          </span>
        </div>

        <div className="flex items-center gap-1.5" data-export-ignore="true">
          {!isFinished && (
            <button
              type="button"
              onClick={() => setTypedCount(totalChars)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/40 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              立即全顯
            </button>
          )}

          <button
            type="button"
            onClick={onCopyBrief}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-400" />}
            {copied ? '已複製簡報' : '複製簡報'}
          </button>

          <div className="inline-flex items-center rounded-md border border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() => onStepBeach(-1)}
              title="上一段海岸"
              className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-[11px] font-mono-num text-slate-400 bg-slate-900">
              {beach.order}/{totalBeaches}
            </span>
            <button
              type="button"
              onClick={() => onStepBeach(1)}
              title="下一段海岸"
              className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="返回全幅地圖"
            className="p-1.5 rounded-md bg-slate-800 hover:bg-red-500/25 text-slate-300 hover:text-red-200 border border-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 內容捲動區 */}
      <div className="p-4 space-y-4 overflow-y-auto max-h-[72vh] lg:max-h-[640px]">
        {/* 1. 打字機逐行解碼終端區塊（點擊可立即跳過動畫） */}
        <div
          onClick={() => !isFinished && setTypedCount(totalChars)}
          className="rounded-xl border border-sky-500/30 bg-[#040914] p-3.5 font-mono-num text-xs sm:text-[13px] leading-relaxed space-y-1.5 cursor-pointer"
          title={isFinished ? undefined : '點擊立即顯示全部內容'}
        >
          <div className="flex items-center justify-between text-[11px] text-slate-500 border-b border-slate-800/80 pb-1.5 mb-2">
            <span>INTEL STREAM // {dayLabel}</span>
            <span>{isFinished ? 'DECODE COMPLETE' : 'DECODING...'}</span>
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
                      ? `font-bold pt-1 ${st.text}`
                      : idx === 0
                        ? 'font-bold text-sky-300'
                        : 'text-slate-200'
                  }
                >
                  {text}
                  {isCurrentTyping && (
                    <span className="inline-block w-2 h-3.5 ml-0.5 bg-sky-400 animate-pulse align-middle" />
                  )}
                </div>
              );
            });
          })()}
        </div>

        {/* 2. 核心氣象海象數據卡（隨打字機進度浮現） */}
        <div
          className={`grid grid-cols-2 sm:grid-cols-4 gap-2.5 transition-all duration-300 ${
            showMetrics ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
          }`}
        >
          <div className="rounded-lg border border-slate-800 bg-[#0b1528] p-2.5">
            <div className="text-[11px] text-slate-400">當天天氣</div>
            <div className="mt-1 flex items-center gap-2">
              <WeatherIcon code={beach.weather_code} hasLightning={beach.has_lightning} className="w-6 h-6 shrink-0" />
              <span className="text-sm font-bold text-white truncate">{beach.weather_label}</span>
            </div>
            <LightningBadge active={beach.has_lightning} />
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0b1528] p-2.5">
            <div className="text-[11px] text-slate-400">平均風速／側風</div>
            <div className="mt-1 flex items-center gap-1.5 font-mono-num">
              <Wind className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="text-base font-black text-white">{beach.avg_wind_speed_ms}</span>
              <span className="text-xs text-slate-400">m/s</span>
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-300 font-mono-num">
              <Navigation
                className="w-3 h-3 text-sky-300"
                style={{ transform: `rotate(${(beach.wind_dir_deg + 180) % 360}deg)` }}
              />
              {beach.wind_dir_label}・側風 {beach.crosswind_ms}m/s
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0b1528] p-2.5">
            <div className="text-[11px] text-slate-400">有效浪高</div>
            <div className="mt-1 flex items-center gap-1.5 font-mono-num">
              <Waves className="w-4 h-4 text-cyan-400 shrink-0" />
              <span className="text-base font-black text-cyan-200">{beach.wave_height_m.toFixed(2)}</span>
              <span className="text-xs text-slate-400">m</span>
            </div>
            <div className="mt-0.5 text-[11px] text-slate-400">{beach.sea_state_label}</div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#0b1528] p-2.5">
            <div className="text-[11px] text-slate-400">最佳登陸時窗</div>
            <div className="mt-1 flex items-start gap-1 text-xs sm:text-sm font-bold text-sky-200 font-mono-num">
              <Clock className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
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

        {/* 4. 共軍 5 類 10 型載具逐項研判 */}
        <div
          className={`space-y-2 transition-all duration-300 ${
            showVehicles ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2 pointer-events-none'
          }`}
        >
          <div className="text-xs font-bold text-slate-300 tracking-wide">
            共軍兩棲載具適宜度明細（含吃水線與受限原因）
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {beach.category_assessments.map((cat) => {
              const cst = STATUS_META[cat.status];
              return (
                <div
                  key={cat.category_id}
                  className="rounded-xl border border-slate-800 bg-[#0b1528] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                    <div className="flex items-center gap-2">
                      <VehicleSilhouetteIcon iconKey={cat.icon} className="w-6 h-4 text-sky-300 shrink-0" />
                      <span className="text-xs font-bold text-white">{cat.short_name}</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded border text-[11px] font-bold ${cst.badge}`}>
                      {cst.short}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800/80">
                    {cat.vehicles.map((v) => {
                      const vst = STATUS_META[v.status];
                      return (
                        <div key={v.vehicle_id} className="py-1.5 first:pt-0 last:pb-0 space-y-1">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-bold text-slate-100">{v.name}</span>
                            <span className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-bold ${vst.badge}`}>
                              {vst.short}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-num text-sky-300/90">
                            吃水 {v.draft_display}
                          </div>
                          <div className="text-[11px] text-slate-400 leading-snug">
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
