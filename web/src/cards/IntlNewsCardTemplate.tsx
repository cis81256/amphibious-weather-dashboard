import React from 'react';
import { Compass, Globe2, Plane, ShieldAlert } from 'lucide-react';
import type { CardTheme, IntlNewsCardData } from './types';

interface IntlNewsCardTemplateProps {
  data: IntlNewsCardData;
  theme: CardTheme;
  footerText: string;
  showFooter: boolean;
}

export const IntlNewsCardTemplate: React.FC<IntlNewsCardTemplateProps> = ({
  data,
  theme,
  footerText,
  showFooter
}) => {
  const isLight = theme === 'light';

  const sectionBoxStyle: React.CSSProperties = {
    border: isLight ? '2px solid #1d4ed8' : '1.5px solid #38bdf8',
    background: isLight ? '#ffffff' : 'rgba(9, 24, 48, 0.88)'
  };

  const sectionHeaderStyle = (accentRed = false): React.CSSProperties => ({
    background: isLight
      ? accentRed
        ? '#b91c1c'
        : '#1e3a8a'
      : accentRed
        ? '#b91c1c'
        : '#0f3668',
    color: '#ffffff'
  });

  return (
    <div
      style={{
        width: '540px',
        fontFamily: '"Noto Sans TC", "Microsoft JhengHei", sans-serif',
        background: isLight
          ? '#f8fafc'
          : 'linear-gradient(180deg, #061328 0%, #0b1f3f 55%, #050f20 100%)',
        color: isLight ? '#0f172a' : '#f8fafc',
        border: isLight ? '4px solid #1e3a8a' : '3px solid #38bdf8',
        borderRadius: '14px',
        padding: '15px 17px 14px',
        boxSizing: 'border-box'
      }}
    >
      {/* 頁首 */}
      <div
        className="rounded-xl px-4 py-2.5 flex items-center justify-between gap-2"
        style={{
          background: isLight
            ? 'linear-gradient(90deg, #1e3a8a 0%, #1d4ed8 100%)'
            : 'linear-gradient(90deg, #0b264e 0%, #163f78 100%)',
          border: isLight ? 'none' : '1.5px solid #38bdf8'
        }}
      >
        <div>
          <h1 className="text-[28px] font-black tracking-widest text-white leading-none">
            國際 軍事 新聞
          </h1>
          <div className="text-[11px] font-bold text-sky-200 mt-1">{data.date_range_label}</div>
        </div>
        <div
          className="font-mono-num text-[14px] font-black px-2.5 py-1 rounded shrink-0"
          style={{
            background: '#ffffff',
            color: '#0f172a'
          }}
        >
          {data.roc_date_with_day}
        </div>
      </div>

      {/* 一、國際現勢 */}
      <div className="mt-3 rounded-xl overflow-hidden" style={sectionBoxStyle}>
        <div className="px-3 py-1 text-[14px] font-black flex items-center gap-1.5" style={sectionHeaderStyle(false)}>
          <Globe2 className="w-4 h-4 shrink-0" /> 國際現勢
        </div>
        <div className="p-2.5 space-y-2">
          {data.intl_items.slice(0, 3).map((item, idx) => (
            <div key={idx} className="leading-snug">
              <div className="flex items-start gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                  style={{ background: isLight ? '#1d4ed8' : '#38bdf8' }}
                />
                <div className="min-w-0">
                  <div className="text-[14px] font-black" style={{ color: isLight ? '#991b1b' : '#fde047' }}>
                    {item.title}
                  </div>
                  <div className="text-[12.5px] font-medium mt-0.5" style={{ color: isLight ? '#1e293b' : '#e2e8f0' }}>
                    {item.body}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 二、亞太動態 */}
      <div className="mt-2.5 rounded-xl overflow-hidden" style={sectionBoxStyle}>
        <div className="px-3 py-1 text-[14px] font-black flex items-center gap-1.5" style={sectionHeaderStyle(false)}>
          <Plane className="w-4 h-4 shrink-0" /> 亞太動態
        </div>
        <div className="p-2.5 space-y-2">
          {data.indopac_items.slice(0, 3).map((item, idx) => (
            <div key={idx} className="leading-snug">
              <div className="flex items-start gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                  style={{ background: isLight ? '#1d4ed8' : '#38bdf8' }}
                />
                <div className="min-w-0">
                  <div className="text-[14px] font-black" style={{ color: isLight ? '#991b1b' : '#fde047' }}>
                    {item.title}
                  </div>
                  <div className="text-[12.5px] font-medium mt-0.5" style={{ color: isLight ? '#1e293b' : '#e2e8f0' }}>
                    {item.body}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 三、兩岸軍情（自動串接國防部 06:00 數據表） */}
      <div className="mt-2.5 rounded-xl overflow-hidden" style={sectionBoxStyle}>
        <div className="px-3 py-1 text-[14px] font-black flex items-center gap-1.5" style={sectionHeaderStyle(true)}>
          <ShieldAlert className="w-4 h-4 shrink-0" /> 兩岸軍情（國防部每日 06:00 公布）
        </div>
        <div className="p-2.5 space-y-2">
          {/* 國防部近 3 日統計表 */}
          <table
            className="w-full text-center text-[12.5px] border-collapse"
            style={{
              border: isLight ? '1.5px solid #1e3a8a' : '1px solid #38bdf8'
            }}
          >
            <thead>
              <tr
                style={{
                  background: isLight ? '#dbeafe' : '#0f3668',
                  color: isLight ? '#0f172a' : '#ffffff'
                }}
              >
                <th className="py-1 px-2 border font-black" style={{ borderColor: isLight ? '#93c5fd' : '#1e4e8c' }}>通報日期</th>
                <th className="py-1 px-2 border font-black" style={{ borderColor: isLight ? '#93c5fd' : '#1e4e8c' }}>共機</th>
                <th className="py-1 px-2 border font-black" style={{ borderColor: isLight ? '#93c5fd' : '#1e4e8c' }}>共艦</th>
                <th className="py-1 px-2 border font-black" style={{ borderColor: isLight ? '#93c5fd' : '#1e4e8c' }}>公務船</th>
              </tr>
            </thead>
            <tbody>
              {data.mnd_recent_3d.slice(0, 3).map((row) => (
                <tr
                  key={row.date}
                  style={{
                    background: isLight ? '#ffffff' : '#071426',
                    color: isLight ? '#0f172a' : '#f8fafc'
                  }}
                >
                  <td className="py-1 px-2 border font-mono-num font-bold" style={{ borderColor: isLight ? '#cbd5e1' : '#1e3a5f' }}>
                    {row.date}
                  </td>
                  <td
                    className="py-1 px-2 border font-mono-num font-black"
                    style={{
                      borderColor: isLight ? '#cbd5e1' : '#1e3a5f',
                      color: row.aircraft >= 15 ? '#ef4444' : undefined
                    }}
                  >
                    {row.aircraft} 架次
                  </td>
                  <td className="py-1 px-2 border font-mono-num font-bold" style={{ borderColor: isLight ? '#cbd5e1' : '#1e3a5f' }}>
                    {row.ships} 艘次
                  </td>
                  <td className="py-1 px-2 border font-mono-num font-bold" style={{ borderColor: isLight ? '#cbd5e1' : '#1e3a5f' }}>
                    {row.official_vessels} 艘次
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {data.strait_items.slice(0, 2).map((item, idx) => (
            <div key={idx} className="flex items-start gap-1.5 leading-snug">
              <span
                className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0"
                style={{ background: '#ef4444' }}
              />
              <div className="min-w-0">
                <div className="text-[13.5px] font-black" style={{ color: isLight ? '#991b1b' : '#fca5a5' }}>
                  {item.title}
                </div>
                <div className="text-[12px] font-medium" style={{ color: isLight ? '#1e293b' : '#e2e8f0' }}>
                  {item.body}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 四、情報研析＋綜合判斷 */}
      <div className="mt-2.5 rounded-xl overflow-hidden" style={sectionBoxStyle}>
        <div className="px-3 py-1 text-[14px] font-black flex items-center gap-1.5" style={sectionHeaderStyle(false)}>
          <Compass className="w-4 h-4 shrink-0" /> 情報研析
        </div>
        <div className="p-2.5 space-y-1.5">
          {data.analysis.map((item, idx) => (
            <div key={idx} className="flex items-start gap-1.5 text-[12.5px] leading-snug">
              <span
                className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                style={{ background: isLight ? '#1e3a8a' : '#facc15' }}
              />
              <div>
                <strong style={{ color: isLight ? '#1e3a8a' : '#fde047' }}>{item.region}：</strong>
                <span style={{ color: isLight ? '#0f172a' : '#f1f5f9' }}>{item.text}</span>
              </div>
            </div>
          ))}

          <div
            className="mt-2 rounded-lg p-2 flex items-center gap-2.5"
            style={{
              background: isLight ? '#fef2f2' : '#450a0a',
              border: '1.5px solid #dc2626'
            }}
          >
            <span
              className="px-2 py-1 rounded text-[13px] font-black shrink-0"
              style={{ background: '#dc2626', color: '#ffffff' }}
            >
              綜合判斷
            </span>
            <span
              className="text-[13px] font-black leading-snug"
              style={{ color: isLight ? '#991b1b' : '#fecaca' }}
            >
              {data.judgment}
            </span>
          </div>
        </div>
      </div>

      {/* 頁尾來源與落款 */}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="text-[10px] font-medium leading-tight" style={{ color: isLight ? '#475569' : '#94a3b8' }}>
          {data.sources_note}
        </div>
        {showFooter && footerText.trim() && (
          <div
            className="text-[15px] font-black italic tracking-wide shrink-0 px-2.5 py-0.5 rounded"
            style={{
              background: '#1e3a8a',
              color: '#ffffff',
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
