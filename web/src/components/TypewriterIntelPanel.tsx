import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FastForward,
  Navigation,
  Ship,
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
  const [activeTab, setActiveTab] = useState<'intel' | 'vehicles'>('intel');

  const intelLines = useMemo(() => {
    const cwZh =
      beach.crosswind_impact === 'none'
        ? '無明顯側風'
        : beach.crosswind_impact === 'moderate'
          ? '中度側風'
          : '強側風威脅';
    return [
      `[目標] ${String(beach.order).padStart(2, '0')} ${beach.beach_name}（${beach.substrate_label}）`,
      `[氣象] ${beach.weather_label}｜風速 ${beach.avg_wind_speed_ms}m/s (${beach.wind_dir_label})｜側風 ${beach.crosswind_ms}m/s（${cwZh}）`,
      `[海象] 浪高 ${beach.wave_height_m.toFixed(2)}m（${beach.sea_state_label}）｜能見度 ${beach.visibility_km}km｜雷擊：${beach.has_lightning ? '⚠有' : '無'}`,
      `[研判] ${st.label}｜有利登陸時段 ${beach.best_landing_window} — ${beach.tactical_summary}`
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
    }, 16);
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

  return (
    <aside className="rounded-xl border border-sky-500/35 bg-[#07101f]/96 shadow-[0_12px_40px_rgba(0,0,0,0.6)] flex flex-col overflow-hidden w-full max-w-full min-w-0 lg:h-[calc(100dvh-136px)] lg:min-h-[430px] lg:max-h-[780px]">
      {/* 終端標題列（含分頁切換，鎖定單排高度） */}
      <div className="px-3.5 py-2.5 border-b border-slate-800 bg-[#0b1629] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Terminal className="w-4 h-4 text-sky-400 shrink-0" />
          <span className="text-base sm:text-lg font-black text-white truncate">
            {String(beach.order).padStart(2, '0')} {beach.short_name}
          </span>
          <span className={`shrink-0 px-2 py-0.5 rounded-md border text-xs sm:text-sm font-bold ${st.badge}`}>
            {st.label}
          </span>

          {/* 右側雙分頁：確保 16:9 螢幕一屏看全零裁切 */}
          <div
            className="inline-flex items-center rounded-lg bg-[#060d19] p-0.5 border border-slate-700/80 ml-1"
            data-export-ignore="true"
          >
            <button
              type="button"
              onClick={() => setActiveTab('intel')}
              className={`px-2.5 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
                activeTab === 'intel' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              情報與潮汐
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('vehicles')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs sm:text-sm font-bold transition cursor-pointer ${
                activeTab === 'vehicles' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              <Ship className="w-3.5 h-3.5" />
              10型載具
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5" data-export-ignore="true">
          {!isFinished && activeTab === 'intel' && (
            <button
              type="button"
              onClick={() => setTypedCount(totalChars)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/40 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              全顯
            </button>
          )}

          <button
            type="button"
            onClick={onCopyBrief}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs sm:text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-400" />}
            {copied ? '已複製' : '複製'}
          </button>

          <div className="inline-flex items-center rounded-lg border border-slate-700 overflow-hidden">
            <button
              type="button"
              onClick={() => onStepBeach(-1)}
              title="上一段海岸"
              className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-xs sm:text-sm font-mono-num text-slate-300 bg-slate-900">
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
            className="p-1 rounded-lg bg-slate-800 hover:bg-red-500/25 text-slate-200 hover:text-red-200 border border-slate-700 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 內容捲動區（內部空間充裕，16:9 下 Tab 1 一屏看全無須捲動） */}
      <div className="p-3 space-y-2.5 overflow-y-auto flex-1 min-h-0 min-w-0">
        {activeTab === 'intel' ? (
          <>
            {/* 1. 打字機逐行解碼終端 */}
            <div
              onClick={() => !isFinished && setTypedCount(totalChars)}
              className="rounded-xl border border-sky-500/30 bg-[#040914] p-3 font-mono-num text-sm sm:text-base leading-snug space-y-1.5 cursor-pointer break-words"
              title={isFinished ? undefined : '點擊立即顯示全部內容'}
            >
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
                          ? `font-bold pt-0.5 ${st.text}`
                          : idx === 0
                            ? 'font-bold text-sky-300'
                            : 'text-slate-100'
                      }
                    >
                      {text}
                      {isCurrentTyping && (
                        <span className="inline-block w-2 h-4 ml-1 bg-sky-400 animate-pulse align-middle" />
                      )}
                    </div>
                  );
                });
              })()}
            </div>

            {/* 2. 核心 4 格精巧大字數據卡 */}
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
              <div className="rounded-lg border border-slate-800 bg-[#0b1528] px-3 py-2 min-w-0">
                <div className="text-xs text-slate-400">當天天氣</div>
                <div className="mt-1 flex items-center gap-2">
                  <WeatherIcon code={beach.weather_code} hasLightning={beach.has_lightning} className="w-6 h-6 shrink-0" />
                  <span className="text-base font-bold text-white truncate">{beach.weather_label}</span>
                  <LightningBadge active={beach.has_lightning} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0b1528] px-3 py-2 min-w-0">
                <div className="text-xs text-slate-400">風速／側風</div>
                <div className="mt-0.5 flex items-baseline gap-1 font-mono-num">
                  <Wind className="w-4 h-4 text-sky-400 shrink-0 self-center" />
                  <span className="text-lg font-black text-white">{beach.avg_wind_speed_ms}</span>
                  <span className="text-xs text-slate-300">m/s</span>
                  <Navigation
                    className="w-3.5 h-3.5 text-sky-300 shrink-0 self-center ml-1"
                    style={{ transform: `rotate(${(beach.wind_dir_deg + 180) % 360}deg)` }}
                  />
                  <span className="text-xs text-slate-300 truncate">{beach.wind_dir_label}</span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0b1528] px-3 py-2 min-w-0">
                <div className="text-xs text-slate-400">有效浪高</div>
                <div className="mt-0.5 flex items-baseline gap-1.5 font-mono-num">
                  <Waves className="w-4 h-4 text-cyan-400 shrink-0 self-center" />
                  <span className="text-lg font-black text-cyan-200">{beach.wave_height_m.toFixed(2)}m</span>
                  <span className="text-xs text-slate-400 truncate">{beach.sea_state_label.split(' ')[0]}</span>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0b1528] px-3 py-2 min-w-0">
                <div className="text-xs text-slate-400">有利登陸時段</div>
                <div className="mt-0.5 flex items-center gap-1 text-sm sm:text-base font-bold text-sky-200 font-mono-num truncate">
                  <Clock className="w-4 h-4 text-sky-400 shrink-0" />
                  <span className="truncate">{beach.best_landing_window}</span>
                </div>
              </div>
            </div>

            {/* 3. 每日滿潮 ▲／乾潮 ▼ 24 小時潮位曲線圖 */}
            <TideCurveChart
              tideSchedule={beach.tide_schedule}
              hourlySlots={beach.hourly_slots}
              activeSlotIndex={activeSlotIndex}
            />

            {/* 4. 5 大載具類別快速燈號列（點擊即跳至 10 型載具明細分頁） */}
            <div className="rounded-lg border border-slate-800 bg-[#0b1528] px-3 py-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs sm:text-sm font-bold text-slate-400 mr-1">載具速覽：</span>
                {beach.category_assessments.map((cat) => {
                  const cst = STATUS_META[cat.status];
                  return (
                    <button
                      key={cat.category_id}
                      type="button"
                      onClick={() => setActiveTab('vehicles')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs sm:text-sm font-bold cursor-pointer transition hover:brightness-110 ${cst.badge}`}
                    >
                      <VehicleSilhouetteIcon iconKey={cat.icon} className="w-5 h-3.5 shrink-0" />
                      {cat.short_name}・{cst.short}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('vehicles')}
                className="text-xs sm:text-sm font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
              >
                展開 10 型吃水明細 →
              </button>
            </div>
          </>
        ) : (
          /* 分頁二：共軍 5 類 10 型載具完整大字明細 */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {beach.category_assessments.map((cat) => {
              const cst = STATUS_META[cat.status];
              return (
                <div
                  key={cat.category_id}
                  className="rounded-xl border border-slate-800 bg-[#0b1528] p-3 space-y-2 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <VehicleSilhouetteIcon iconKey={cat.icon} className="w-6 h-4 text-sky-300 shrink-0" />
                      <span className="text-base font-bold text-white truncate">{cat.short_name}</span>
                    </div>
                    <span className={`shrink-0 px-2 py-0.5 rounded-md border text-xs sm:text-sm font-bold ${cst.badge}`}>
                      {cst.short}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-800/80">
                    {cat.vehicles.map((v) => {
                      const vst = STATUS_META[v.status];
                      return (
                        <div key={v.vehicle_id} className="py-1.5 first:pt-0 last:pb-0 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm sm:text-base font-bold text-slate-100 break-words">{v.name}</span>
                            <span className={`shrink-0 px-2 py-0.5 rounded border text-xs font-bold ${vst.badge}`}>
                              {vst.short}
                            </span>
                          </div>
                          <div className="text-xs sm:text-sm font-mono-num text-sky-300">
                            吃水線：{v.draft_display}
                          </div>
                          <div className="text-xs sm:text-sm text-slate-300 leading-snug break-words">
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
        )}
      </div>
    </aside>
  );
};
