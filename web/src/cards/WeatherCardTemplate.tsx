import React from 'react';
import { Cloud, CloudRain, Sun, Sunrise, Waves } from 'lucide-react';
import type { CardTheme, HukouWeatherCardData } from './types';

interface WeatherCardTemplateProps {
  data: HukouWeatherCardData;
  theme: CardTheme;
  footerText: string;
  showFooter: boolean;
}

function heatBadgeStyle(level: HukouWeatherCardData['heat_danger']['level']) {
  if (level === 'danger') return { bg: '#dc2626', text: '#ffffff', border: '#991b1b' };
  if (level === 'caution') return { bg: '#ea580c', text: '#ffffff', border: '#9a3412' };
  if (level === 'watch') return { bg: '#facc15', text: '#111827', border: '#ca8a04' };
  return { bg: '#16a34a', text: '#ffffff', border: '#166534' };
}

function rainBarColor(prob: number, isLight: boolean): string {
  if (prob >= 60) return isLight ? '#1d4ed8' : '#38bdf8';
  if (prob >= 35) return isLight ? '#0284c7' : '#0ea5e9';
  return isLight ? '#94a3b8' : '#334155';
}

export const WeatherCardTemplate: React.FC<WeatherCardTemplateProps> = ({
  data,
  theme,
  footerText,
  showFooter
}) => {
  const isLight = theme === 'light';
  const heatStyle = heatBadgeStyle(data.heat_danger.level);

  // 繪製北部 6 日氣溫折線 SVG
  const days = data.trend_6d.slice(0, 6);
  const allTemps = days.flatMap((d) => [d.temp_min, d.temp_max]);
  const tMinBound = Math.floor((Math.min(...allTemps, 10) - 2) / 2) * 2;
  const tMaxBound = Math.ceil((Math.max(...allTemps, 24) + 2) / 2) * 2;
  const tSpan = Math.max(6, tMaxBound - tMinBound);

  const svgW = 476;
  const svgH = 148;
  const padL = 34;
  const padR = 18;
  const padT = 20;
  const padB = 34;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const xAt = (i: number) => padL + (i / Math.max(1, days.length - 1)) * plotW;
  const yAt = (t: number) => padT + plotH - ((t - tMinBound) / tSpan) * plotH;

  const maxPts = days.map((d, i) => `${xAt(i).toFixed(1)},${yAt(d.temp_max).toFixed(1)}`).join(' ');
  const minPts = days.map((d, i) => `${xAt(i).toFixed(1)},${yAt(d.temp_min).toFixed(1)}`).join(' ');
  const yTicks = [tMinBound, Math.round((tMinBound + tMaxBound) / 2), tMaxBound];

  const isRainyToday = data.condition.includes('雨');
  const isSunnyToday = data.condition.includes('晴') && !data.condition.includes('多雲');

  return (
    <div
      style={{
        width: '540px',
        fontFamily: '"Noto Sans TC", "Microsoft JhengHei", sans-serif',
        background: isLight
          ? '#ffffff'
          : 'linear-gradient(180deg, #07152b 0%, #0a1d3a 55%, #061124 100%)',
        color: isLight ? '#0f172a' : '#f8fafc',
        border: isLight ? '4px solid #1d4ed8' : '3px solid #38bdf8',
        borderRadius: '14px',
        padding: '16px 18px 14px',
        boxSizing: 'border-box'
      }}
    >
      {/* 頁首：民國日期 + 主標題 */}
      <div className="flex items-start justify-between gap-2 pb-2" style={{ borderBottom: isLight ? '3px solid #1e3a8a' : '2px solid #dc2626' }}>
        <div>
          <div className="text-[11px] font-bold tracking-wider" style={{ color: isLight ? '#b91c1c' : '#38bdf8' }}>
            每日氣象戰情圖卡・新竹湖口駐地基準
          </div>
          <h1
            className="text-[26px] font-black leading-tight tracking-tight mt-0.5"
            style={{ color: isLight ? '#0f172a' : '#ffffff' }}
          >
            {data.date_label} {data.location}天氣概述
          </h1>
        </div>
        <div
          className="font-mono-num text-[14px] font-black px-2.5 py-1 rounded shrink-0"
          style={{
            background: isLight ? '#eff6ff' : '#0f294d',
            color: isLight ? '#1e3a8a' : '#e0f2fe',
            border: isLight ? '1.5px solid #1d4ed8' : '1px solid #38bdf8'
          }}
        >
          {data.roc_date}
        </div>
      </div>

      {/* 一、今日天氣 */}
      <div
        className="mt-3 rounded-xl overflow-hidden"
        style={{
          border: isLight ? '2px solid #1d4ed8' : '1.5px solid #38bdf8',
          background: isLight ? '#f8fafc' : 'rgba(9, 24, 48, 0.85)'
        }}
      >
        <div
          className="px-3 py-1 text-[14px] font-black tracking-wide"
          style={{
            background: isLight ? '#1e3a8a' : '#b91c1c',
            color: '#ffffff'
          }}
        >
          一、今日天氣（{data.location}）
        </div>
        <div className="p-3 grid grid-cols-12 gap-2.5 items-center">
          <div
            className="col-span-4 rounded-lg py-3 px-2 flex flex-col items-center justify-center text-center"
            style={{
              background: isLight ? '#ffffff' : '#071426',
              border: isLight ? '1.5px solid #cbd5e1' : '1px solid #1e3a5f'
            }}
          >
            {isRainyToday ? (
              <CloudRain className="w-11 h-11" style={{ color: isLight ? '#0284c7' : '#38bdf8' }} />
            ) : isSunnyToday ? (
              <Sun className="w-11 h-11" style={{ color: '#f59e0b' }} />
            ) : (
              <Cloud className="w-11 h-11" style={{ color: isLight ? '#2563eb' : '#93c5fd' }} />
            )}
            <div className="text-[20px] font-black mt-1.5" style={{ color: isLight ? '#0f172a' : '#ffffff' }}>
              {data.condition}
            </div>
            <div className="font-mono-num text-[12px] font-bold mt-0.5" style={{ color: isLight ? '#475569' : '#94a3b8' }}>
              風速 {data.wind_ms} m/s
            </div>
          </div>

          <div className="col-span-8 space-y-1.5 text-[14px] font-bold">
            <div className="grid grid-cols-2 gap-1.5">
              <div className="px-2.5 py-1 rounded" style={{ background: isLight ? '#ffffff' : '#0d2240', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a5f' }}>
                <span className="text-[11px] block" style={{ color: isLight ? '#475569' : '#93c5fd' }}>氣溫</span>
                <span className="font-mono-num text-[16px] font-black">{data.temp_min}～{data.temp_max}°C</span>
              </div>
              <div className="px-2.5 py-1 rounded" style={{ background: isLight ? '#ffffff' : '#0d2240', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a5f' }}>
                <span className="text-[11px] block" style={{ color: isLight ? '#475569' : '#93c5fd' }}>體感溫度</span>
                <span className="font-mono-num text-[16px] font-black">{data.apparent_min}～{data.apparent_max}°C</span>
              </div>
              <div className="px-2.5 py-1 rounded" style={{ background: isLight ? '#ffffff' : '#0d2240', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a5f' }}>
                <span className="text-[11px] block" style={{ color: isLight ? '#475569' : '#93c5fd' }}>風向風力</span>
                <span className="text-[15px] font-black">{data.wind_text}</span>
              </div>
              <div className="px-2.5 py-1 rounded" style={{ background: isLight ? '#ffffff' : '#0d2240', border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a5f' }}>
                <span className="text-[11px] block" style={{ color: isLight ? '#475569' : '#93c5fd' }}>降雨機率／濕度</span>
                <span className="font-mono-num text-[15px] font-black">{data.rain_prob_pct}% ／ {data.humidity_pct}%</span>
              </div>
            </div>

            <div
              className="px-3 py-1.5 rounded flex items-center justify-between"
              style={{
                background: isLight ? '#ffffff' : '#071426',
                border: isLight ? '1.5px solid #cbd5e1' : '1px solid #1e3a5f'
              }}
            >
              <span className="text-[13px] font-extrabold" style={{ color: isLight ? '#1e293b' : '#cbd5e1' }}>
                中暑危險係數
              </span>
              <span
                className="font-mono-num px-3 py-0.5 rounded font-black text-[15px]"
                style={{
                  background: heatStyle.bg,
                  color: heatStyle.text,
                  border: `1.5px solid ${heatStyle.border}`
                }}
              >
                {data.heat_danger.index} {data.heat_danger.label}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 二、桃園觀音－日照與潮汐條件 */}
      <div
        className="mt-3 rounded-xl overflow-hidden"
        style={{
          border: isLight ? '2px solid #b91c1c' : '1.5px solid #ef4444',
          background: isLight ? '#ffffff' : 'rgba(9, 24, 48, 0.85)'
        }}
      >
        <div
          className="px-3 py-1 text-[14px] font-black tracking-wide"
          style={{ background: '#b91c1c', color: '#ffffff' }}
        >
          二、桃園觀音－日照與潮汐條件
        </div>
        <div className="p-3 space-y-2 text-[14px]">
          <div className="grid grid-cols-12 gap-y-1.5 items-center">
            <div className="col-span-5 font-bold flex items-center gap-1.5" style={{ color: isLight ? '#1e3a8a' : '#93c5fd' }}>
              <Sunrise className="w-4 h-4 shrink-0" style={{ color: '#f59e0b' }} /> 日出／日出後1～3小時
            </div>
            <div className="col-span-7 font-mono-num font-black text-right">
              {data.guanyin_sun_tide.sunrise} ｜ {data.guanyin_sun_tide.sunrise_window}
            </div>

            <div className="col-span-5 font-bold flex items-center gap-1.5" style={{ color: isLight ? '#1e3a8a' : '#93c5fd' }}>
              <Waves className="w-4 h-4 shrink-0" style={{ color: '#0ea5e9' }} /> 高潮時間
            </div>
            <div className="col-span-7 font-mono-num font-black text-right">
              {data.guanyin_sun_tide.high_tides.length ? data.guanyin_sun_tide.high_tides.join('、') : '—'}
            </div>

            <div className="col-span-5 font-bold pl-5" style={{ color: isLight ? '#334155' : '#cbd5e1' }}>
              高潮前 2～3 小時
            </div>
            <div className="col-span-7 font-mono-num font-black text-right">
              {data.guanyin_sun_tide.high_tide_windows.length ? data.guanyin_sun_tide.high_tide_windows.join('、') : '—'}
            </div>
          </div>

          <div
            className="rounded-lg px-3 py-1.5 flex items-center justify-between font-black"
            style={{
              background: data.guanyin_sun_tide.overlap_text !== '無' ? '#fef08a' : isLight ? '#eff6ff' : '#0d2240',
              color: data.guanyin_sun_tide.overlap_text !== '無' ? '#991b1b' : isLight ? '#1e3a8a' : '#e0f2fe',
              border: data.guanyin_sun_tide.overlap_text !== '無' ? '1.5px solid #ca8a04' : isLight ? '1px solid #93c5fd' : '1px solid #38bdf8'
            }}
          >
            <span className="text-[14px]">日照潮汐重疊時段</span>
            <span className="font-mono-num text-[18px]">{data.guanyin_sun_tide.overlap_text}</span>
          </div>
        </div>
      </div>

      {/* 三、北部一週氣溫與降雨趨勢（精準向量圖） */}
      <div
        className="mt-3 rounded-xl overflow-hidden"
        style={{
          border: isLight ? '2px solid #1d4ed8' : '1.5px solid #38bdf8',
          background: isLight ? '#ffffff' : 'rgba(9, 24, 48, 0.85)'
        }}
      >
        <div
          className="px-3 py-1 text-[14px] font-black tracking-wide flex items-center justify-between"
          style={{ background: isLight ? '#b91c1c' : '#b91c1c', color: '#ffffff' }}
        >
          <span>三、北部 6 日氣溫與降雨趨勢</span>
          <span className="font-mono-num text-[11px] font-bold opacity-90">
            {days[0]?.label}～{days[days.length - 1]?.label}
          </span>
        </div>

        <div className="p-2.5 space-y-2">
          {/* 6 日高低溫雙折線 SVG */}
          <div className="rounded-lg p-1.5" style={{ background: isLight ? '#f8fafc' : '#071426' }}>
            <div className="flex items-center justify-between px-1 text-[11px] font-bold mb-0.5">
              <span style={{ color: isLight ? '#334155' : '#cbd5e1' }}>氣溫趨勢（°C）</span>
              <span className="flex items-center gap-3">
                <span style={{ color: '#ef4444' }}>● 最高溫</span>
                <span style={{ color: isLight ? '#2563eb' : '#38bdf8' }}>● 最低溫</span>
              </span>
            </div>
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-auto block">
              {yTicks.map((t) => (
                <g key={t}>
                  <line
                    x1={padL}
                    y1={yAt(t)}
                    x2={svgW - padR}
                    y2={yAt(t)}
                    stroke={isLight ? '#cbd5e1' : '#1e3a5f'}
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={padL - 5}
                    y={yAt(t) + 3.5}
                    textAnchor="end"
                    fontSize="10"
                    fontWeight="700"
                    fill={isLight ? '#475569' : '#94a3b8'}
                    fontFamily="Arial, sans-serif"
                  >
                    {t}°
                  </text>
                </g>
              ))}
              <polyline fill="none" stroke="#ef4444" strokeWidth="2.8" points={maxPts} />
              <polyline fill="none" stroke={isLight ? '#2563eb' : '#38bdf8'} strokeWidth="2.5" points={minPts} />
              {days.map((d, i) => {
                const x = xAt(i);
                const yHi = yAt(d.temp_max);
                const yLo = yAt(d.temp_min);
                return (
                  <g key={d.date}>
                    <circle cx={x} cy={yHi} r="4" fill="#ef4444" stroke="#ffffff" strokeWidth="1.2" />
                    <text
                      x={x}
                      y={yHi - 7}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill={isLight ? '#b91c1c' : '#fca5a5'}
                      fontFamily="Arial, sans-serif"
                    >
                      {d.temp_max}°
                    </text>
                    <circle cx={x} cy={yLo} r="3.5" fill={isLight ? '#2563eb' : '#38bdf8'} stroke="#ffffff" strokeWidth="1.2" />
                    <text
                      x={x}
                      y={yLo + 13}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight="700"
                      fill={isLight ? '#1d4ed8' : '#7dd3fc'}
                      fontFamily="Arial, sans-serif"
                    >
                      {d.temp_min}°
                    </text>
                    <text
                      x={x}
                      y={svgH - 6}
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="800"
                      fill={isLight ? '#0f172a' : '#e2e8f0'}
                      fontFamily="Arial, Noto Sans TC, sans-serif"
                    >
                      {d.label}({d.weekday})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* 未來 6 日降雨機率色塊條 */}
          <div className="grid grid-cols-6 gap-1.5 text-center">
            {days.map((d) => (
              <div
                key={d.date}
                className="rounded-md py-1.5 px-1"
                style={{
                  background: isLight ? '#f1f5f9' : '#0d2240',
                  border: isLight ? '1px solid #cbd5e1' : '1px solid #1e3a5f'
                }}
              >
                <div className="font-mono-num text-[10px] font-bold" style={{ color: isLight ? '#334155' : '#93c5fd' }}>
                  {d.label}
                </div>
                <div
                  className="font-mono-num text-[13px] font-black mt-0.5 rounded py-0.5"
                  style={{
                    background: rainBarColor(d.rain_prob, isLight),
                    color: '#ffffff'
                  }}
                >
                  {d.rain_prob}%
                </div>
                <div className="text-[10px] font-bold mt-0.5 truncate" style={{ color: isLight ? '#0f172a' : '#e2e8f0' }}>
                  {d.weather_label}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 四、綜合分析與判斷 */}
      <div
        className="mt-3 rounded-xl overflow-hidden"
        style={{
          border: isLight ? '2px solid #b91c1c' : '1.5px solid #ef4444',
          background: isLight ? '#ffffff' : 'rgba(9, 24, 48, 0.9)'
        }}
      >
        <div
          className="px-3 py-1 text-[14px] font-black tracking-wide"
          style={{ background: '#b91c1c', color: '#ffffff' }}
        >
          四、綜合分析與判斷
        </div>
        <div className="p-3 space-y-1.5">
          {data.analysis_points.map((pt, idx) => (
            <div key={idx} className="flex items-start gap-2 text-[13.5px] font-bold leading-snug">
              <span
                className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                style={{ background: isLight ? '#1d4ed8' : '#facc15' }}
              />
              <span>{pt}</span>
            </div>
          ))}
          {data.headline_tip && (
            <div
              className="mt-2 rounded-lg px-3 py-1.5 text-center text-[15px] font-black tracking-wide"
              style={{
                background: isLight ? '#fef08a' : '#facc15',
                color: '#0f172a'
              }}
            >
              {data.headline_tip}
            </div>
          )}
        </div>
      </div>

      {/* 頁尾來源與落款 */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="text-[10px] font-medium leading-tight" style={{ color: isLight ? '#475569' : '#94a3b8' }}>
          {data.source_note}
        </div>
        {showFooter && footerText.trim() && (
          <div
            className="text-[15px] font-black italic tracking-wide shrink-0 px-2.5 py-0.5 rounded"
            style={{
              color: isLight ? '#b91c1c' : '#ffffff',
              background: isLight ? 'transparent' : '#1e3a8a',
              border: isLight ? 'none' : '1px solid #38bdf8'
            }}
          >
            {footerText}
          </div>
        )}
      </div>
    </div>
  );
};
