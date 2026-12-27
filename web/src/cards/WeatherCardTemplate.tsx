import React from 'react';
import { Cloud, CloudRain, Sun, Sunrise, Waves } from 'lucide-react';
import type { HukouWeatherCardData } from './types';
import { XunleiCardFooter, XunleiCardHeader, XunleiSectionPanel } from './CardChrome';
import { formatRocDateBadge } from './newsUtils';

interface WeatherCardTemplateProps {
  data: HukouWeatherCardData;
  footerText: string;
  showFooter: boolean;
}

function heatBadgeColors(level: HukouWeatherCardData['heat_danger']['level']) {
  if (level === 'danger') {
    return { bg: 'var(--xl-alert-red)', fg: '#F8FAFC', border: '#ef4444' };
  }
  if (level === 'caution') {
    return { bg: 'var(--xl-caution-orange)', fg: '#F8FAFC', border: '#fb923c' };
  }
  if (level === 'watch') {
    return { bg: 'var(--xl-watch-amber)', fg: 'var(--xl-accent-yellow-ink)', border: '#fcd34d' };
  }
  return { bg: 'var(--xl-safe-green)', fg: '#0A1628', border: '#34d399' };
}

function rainBadgeColors(prob: number) {
  if (prob >= 60) return { bg: '#0284c7', fg: '#F8FAFC' };
  if (prob >= 35) return { bg: '#1d4ed8', fg: '#F8FAFC' };
  return { bg: '#1e3557', fg: '#CBD5E1' };
}

export const WeatherCardTemplate: React.FC<WeatherCardTemplateProps> = ({
  data,
  footerText,
  showFooter
}) => {
  const heat = heatBadgeColors(data.heat_danger.level);
  const weekdayMatch = data.date_label.match(/\(([^)]+)\)/);
  const dateBadge = formatRocDateBadge(data.roc_date, weekdayMatch?.[1]);

  // 北部 6 日氣溫折線 SVG（專為 1080px 畫布設計）
  const days = data.trend_6d.slice(0, 6);
  const allTemps = days.flatMap((d) => [d.temp_min, d.temp_max]);
  const tMinBound = Math.floor((Math.min(...allTemps, 8) - 2) / 2) * 2;
  const tMaxBound = Math.ceil((Math.max(...allTemps, 24) + 2) / 2) * 2;
  const tSpan = Math.max(6, tMaxBound - tMinBound);

  const svgW = 948;
  const svgH = 246;
  const padL = 62;
  const padR = 46;
  const padT = 36;
  const padB = 52;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const xAt = (i: number) => padL + (i / Math.max(1, days.length - 1)) * plotW;
  const yAt = (t: number) => padT + plotH - ((t - tMinBound) / tSpan) * plotH;

  const maxPts = days.map((d, i) => `${xAt(i).toFixed(1)},${yAt(d.temp_max).toFixed(1)}`).join(' ');
  const minPts = days.map((d, i) => `${xAt(i).toFixed(1)},${yAt(d.temp_min).toFixed(1)}`).join(' ');
  const midTick = Math.round((tMinBound + tMaxBound) / 2);
  const yTicks = [tMinBound, midTick, tMaxBound];

  const isRainyToday = data.condition.includes('雨');
  const isSunnyToday = data.condition.includes('晴') && !data.condition.includes('多雲');
  const hasOverlap = Boolean(data.guanyin_sun_tide.overlap_text && data.guanyin_sun_tide.overlap_text !== '無');
  const rangeMeta = days.length ? `${days[0].label}～${days[days.length - 1].label}` : '';

  return (
    <article className="xl-canvas">
      <XunleiCardHeader
        kicker="每日氣象戰情圖卡・新竹湖口駐地基準"
        title={`${data.date_label} ${data.location}天氣概述`}
        dateBadge={dateBadge}
        titleFontSize={42}
      />

      {/* 一、今日天氣 */}
      <XunleiSectionPanel badge={`一、今日天氣（${data.location}）`} meta={`風向 ${data.wind_text}`}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '240px 1fr',
            gap: '22px',
            alignItems: 'stretch'
          }}
        >
          {/* 左側天氣狀態卡（確保「風速 8 m/s」單行不換行） */}
          <div
            style={{
              background: 'var(--xl-panel-bg-deep)',
              border: '1px solid var(--xl-panel-border)',
              borderRadius: '8px',
              padding: '22px 16px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              textAlign: 'center'
            }}
          >
            {isRainyToday ? (
              <CloudRain style={{ width: '82px', height: '82px', color: '#38bdf8' }} />
            ) : isSunnyToday ? (
              <Sun style={{ width: '82px', height: '82px', color: 'var(--xl-accent-yellow)' }} />
            ) : (
              <Cloud style={{ width: '82px', height: '82px', color: '#93c5fd' }} />
            )}
            <div style={{ fontSize: '36px', fontWeight: 900, color: 'var(--xl-text-primary)', lineHeight: 1.15, whiteSpace: 'nowrap' }}>
              {data.condition}
            </div>
            <div
              className="xl-tabular"
              style={{
                fontSize: '22px',
                fontWeight: 700,
                color: 'var(--xl-text-secondary)',
                whiteSpace: 'nowrap',
                background: 'rgba(42, 75, 124, 0.35)',
                padding: '6px 14px',
                borderRadius: '6px',
                border: '1px solid rgba(42, 75, 124, 0.7)'
              }}
            >
              風速 {data.wind_ms} m/s
            </div>
          </div>

          {/* 右側主要數據區（氣溫與體感溫度放大至 46px，單位縮小拉開主次） */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div
                style={{
                  background: 'var(--xl-panel-bg-deep)',
                  border: '1px solid var(--xl-panel-border)',
                  borderRadius: '8px',
                  padding: '14px 20px'
                }}
              >
                <div style={{ fontSize: '19px', fontWeight: 700, color: 'var(--xl-text-secondary)' }}>氣溫</div>
                <div className="xl-tabular" style={{ marginTop: '4px', display: 'flex', alignItems: 'baseline', gap: '4px', whiteSpace: 'nowrap' }}>
                  <span style={{ fontSize: '46px', fontWeight: 900, lineHeight: 1.08, color: 'var(--xl-text-primary)' }}>
                    {data.temp_min}～{data.temp_max}
                  </span>
                  <span style={{ fontSize: '22px', fontWeight: 700, color: 'var(--xl-text-secondary)' }}>°C</span>
                </div>
              </div>

              <div
                style={{
                  background: 'var(--xl-panel-bg-deep)',
                  border: '1px solid var(--xl-panel-border)',
                  borderRadius: '8px',
                  padding: '14px 20px'
                }}
              >
                <div style={{ fontSize: '19px', fontWeight: 700, color: 'var(--xl-text-secondary)' }}>體感溫度</div>
                <div className="xl-tabular" style={{ marginTop: '4px', display: 'flex', alignItems: 'baseline', gap: '4px', whiteSpace: 'nowrap' }}>
                  <span style={{ fontSize: '46px', fontWeight: 900, lineHeight: 1.08, color: '#93c5fd' }}>
                    {data.apparent_min}～{data.apparent_max}
                  </span>
                  <span style={{ fontSize: '22px', fontWeight: 700, color: 'var(--xl-text-secondary)' }}>°C</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1.15fr', gap: '14px' }}>
              <div
                style={{
                  background: 'var(--xl-panel-bg-deep)',
                  border: '1px solid var(--xl-panel-border)',
                  borderRadius: '8px',
                  padding: '12px 16px'
                }}
              >
                <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--xl-text-muted)' }}>風向風力</div>
                <div style={{ fontSize: '26px', fontWeight: 900, marginTop: '4px', whiteSpace: 'nowrap' }}>
                  {data.wind_text}
                </div>
              </div>

              <div
                style={{
                  background: 'var(--xl-panel-bg-deep)',
                  border: '1px solid var(--xl-panel-border)',
                  borderRadius: '8px',
                  padding: '12px 16px'
                }}
              >
                <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--xl-text-muted)' }}>降雨機率／濕度</div>
                <div className="xl-tabular" style={{ fontSize: '26px', fontWeight: 900, marginTop: '4px', whiteSpace: 'nowrap' }}>
                  {data.rain_prob_pct}% ／ {data.humidity_pct}%
                </div>
              </div>

              <div
                style={{
                  background: 'var(--xl-panel-bg-deep)',
                  border: '1px solid var(--xl-panel-border)',
                  borderRadius: '8px',
                  padding: '12px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--xl-text-muted)' }}>中暑危險係數</div>
                <div style={{ marginTop: '4px' }}>
                  <span
                    className="xl-tabular"
                    style={{
                      display: 'inline-block',
                      background: heat.bg,
                      color: heat.fg,
                      border: `1.5px solid ${heat.border}`,
                      borderRadius: '6px',
                      padding: '3px 16px',
                      fontSize: '24px',
                      fontWeight: 900,
                      lineHeight: 1.2,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {data.heat_danger.index} {data.heat_danger.label}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </XunleiSectionPanel>

      {/* 二、桃園觀音－日照與潮汐條件 */}
      <XunleiSectionPanel badge="二、桃園觀音－日照與潮汐條件" meta="登陸潮汐重疊檢核">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div
              style={{
                background: 'var(--xl-panel-bg-deep)',
                border: '1px solid var(--xl-panel-border)',
                borderRadius: '8px',
                padding: '14px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '21px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: 'var(--xl-text-secondary)' }}>
                  <Sunrise style={{ width: '24px', height: '24px', color: 'var(--xl-accent-yellow)' }} /> 日出時間
                </span>
                <span className="xl-tabular" style={{ fontSize: '28px', fontWeight: 900, color: 'var(--xl-text-primary)' }}>
                  {data.guanyin_sun_tide.sunrise}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '20px', borderTop: '1px solid rgba(42,75,124,0.55)', paddingTop: '8px' }}>
                <span style={{ color: 'var(--xl-text-muted)', fontWeight: 700 }}>日出後 1～3 小時</span>
                <span className="xl-tabular" style={{ fontSize: '24px', fontWeight: 900, color: '#93c5fd' }}>
                  {data.guanyin_sun_tide.sunrise_window}
                </span>
              </div>
            </div>

            <div
              style={{
                background: 'var(--xl-panel-bg-deep)',
                border: '1px solid var(--xl-panel-border)',
                borderRadius: '8px',
                padding: '14px 20px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '21px' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontWeight: 700, color: 'var(--xl-text-secondary)' }}>
                  <Waves style={{ width: '24px', height: '24px', color: '#38bdf8' }} /> 高潮時間
                </span>
                <span className="xl-tabular" style={{ fontSize: '28px', fontWeight: 900, color: 'var(--xl-text-primary)' }}>
                  {data.guanyin_sun_tide.high_tides.length ? data.guanyin_sun_tide.high_tides.join('、') : '—'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '20px', borderTop: '1px solid rgba(42,75,124,0.55)', paddingTop: '8px' }}>
                <span style={{ color: 'var(--xl-text-muted)', fontWeight: 700 }}>高潮前 2～3 小時</span>
                <span className="xl-tabular" style={{ fontSize: '24px', fontWeight: 900, color: '#93c5fd' }}>
                  {data.guanyin_sun_tide.high_tide_windows.length ? data.guanyin_sun_tide.high_tide_windows.join('、') : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* 獨立滿版日照潮汐重疊時段高亮條 */}
          <div
            className={hasOverlap ? 'xl-yellow-bar' : 'xl-neutral-bar'}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 26px'
            }}
          >
            <span style={{ fontSize: '24px', fontWeight: 900 }}>
              日照潮汐重疊時段（日出後 1–3h ∩ 高潮前 2–3h）
            </span>
            <span className="xl-tabular" style={{ fontSize: '32px', fontWeight: 900, whiteSpace: 'nowrap' }}>
              {data.guanyin_sun_tide.overlap_text}
            </span>
          </div>
        </div>
      </XunleiSectionPanel>

      {/* 三、北部 6 日氣溫與降雨趨勢（右上角日期範圍安全內縮絕不截斷） */}
      <XunleiSectionPanel badge="三、北部 6 日氣溫與降雨趨勢" meta={rangeMeta}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div
            style={{
              background: 'var(--xl-panel-bg-deep)',
              border: '1px solid var(--xl-panel-border)',
              borderRadius: '8px',
              padding: '14px 16px 10px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 8px 6px', fontSize: '19px', fontWeight: 700 }}>
              <span style={{ color: 'var(--xl-text-secondary)' }}>日最高／最低氣溫走勢（°C）</span>
              <span style={{ display: 'inline-flex', gap: '24px' }}>
                <span style={{ color: '#f87171' }}>● 最高溫</span>
                <span style={{ color: '#38bdf8' }}>● 最低溫</span>
              </span>
            </div>
            <svg viewBox={`0 0 ${svgW} ${svgH}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              {yTicks.map((t) => (
                <g key={t}>
                  <line
                    x1={padL}
                    y1={yAt(t)}
                    x2={svgW - padR}
                    y2={yAt(t)}
                    stroke="#2A4B7C"
                    strokeOpacity="0.6"
                    strokeWidth="1.2"
                    strokeDasharray="5 4"
                  />
                  <text
                    x={padL - 12}
                    y={yAt(t) + 6}
                    textAnchor="end"
                    fontSize="18"
                    fontWeight="700"
                    fill="#94A3B8"
                    fontFamily="Noto Sans TC, Arial, sans-serif"
                  >
                    {t}°
                  </text>
                </g>
              ))}
              <polyline fill="none" stroke="#ef4444" strokeWidth="4.5" points={maxPts} />
              <polyline fill="none" stroke="#38bdf8" strokeWidth="4" points={minPts} />
              {days.map((d, i) => {
                const x = xAt(i);
                const yHi = yAt(d.temp_max);
                const yLo = yAt(d.temp_min);
                return (
                  <g key={d.date}>
                    <circle cx={x} cy={yHi} r="7" fill="#ef4444" stroke="#F8FAFC" strokeWidth="2.2" />
                    <text
                      x={x}
                      y={yHi - 14}
                      textAnchor="middle"
                      fontSize="20"
                      fontWeight="900"
                      fill="#fca5a5"
                      fontFamily="Noto Sans TC, Arial, sans-serif"
                    >
                      {d.temp_max}°
                    </text>
                    <circle cx={x} cy={yLo} r="6.5" fill="#38bdf8" stroke="#F8FAFC" strokeWidth="2.2" />
                    <text
                      x={x}
                      y={yLo + 25}
                      textAnchor="middle"
                      fontSize="19"
                      fontWeight="800"
                      fill="#7dd3fc"
                      fontFamily="Noto Sans TC, Arial, sans-serif"
                    >
                      {d.temp_min}°
                    </text>
                    <text
                      x={x}
                      y={svgH - 10}
                      textAnchor="middle"
                      fontSize="20"
                      fontWeight="800"
                      fill="#F8FAFC"
                      fontFamily="Noto Sans TC, Arial, sans-serif"
                    >
                      {d.label} ({d.weekday})
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '12px' }}>
            {days.map((d) => {
              const rb = rainBadgeColors(d.rain_prob);
              return (
                <div
                  key={d.date}
                  style={{
                    background: 'var(--xl-panel-bg-deep)',
                    border: '1px solid var(--xl-panel-border)',
                    borderRadius: '8px',
                    padding: '10px 8px',
                    textAlign: 'center'
                  }}
                >
                  <div className="xl-tabular" style={{ fontSize: '18px', fontWeight: 800, color: 'var(--xl-text-secondary)' }}>
                    {d.label}({d.weekday})
                  </div>
                  <div
                    className="xl-tabular"
                    style={{
                      marginTop: '6px',
                      background: rb.bg,
                      color: rb.fg,
                      borderRadius: '5px',
                      padding: '4px 0',
                      fontSize: '23px',
                      fontWeight: 900
                    }}
                  >
                    {d.rain_prob}%
                  </div>
                  <div style={{ marginTop: '6px', fontSize: '17px', fontWeight: 700, color: 'var(--xl-text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {d.weather_label}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </XunleiSectionPanel>

      {/* 四、綜合分析與判斷 */}
      <XunleiSectionPanel badge="四、綜合分析與判斷">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {data.analysis_points.map((pt, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', fontSize: '23px', fontWeight: 700, lineHeight: 1.48, color: 'var(--xl-text-primary)' }}>
              <span className="xl-square-bullet" />
              <span>{pt}</span>
            </div>
          ))}
          {data.headline_tip && (
            <div className="xl-yellow-bar" style={{ marginTop: '4px' }}>
              {data.headline_tip}
            </div>
          )}
        </div>
      </XunleiSectionPanel>

      <XunleiCardFooter
        sourceText="資料來源：Open-Meteo（新竹湖口／桃園觀音實測預報）、中央氣象署公開基準"
        footerText={footerText}
        showFooter={showFooter}
      />
    </article>
  );
};
