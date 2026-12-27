import React from 'react';
import { AlertTriangle, FileSearch, Newspaper, Shield } from 'lucide-react';
import type { CardTheme, PlaAnalysisCardData } from './types';

interface PlaAnalysisCardTemplateProps {
  data: PlaAnalysisCardData;
  theme: CardTheme;
  footerText: string;
  showFooter: boolean;
}

export const PlaAnalysisCardTemplate: React.FC<PlaAnalysisCardTemplateProps> = ({
  data,
  theme,
  footerText,
  showFooter
}) => {
  const isLight = theme === 'light';
  const latest = data.latest_mnd;

  const boxStyle: React.CSSProperties = {
    border: isLight ? '2px solid #991b1b' : '1.5px solid #ef4444',
    background: isLight ? '#ffffff' : 'rgba(13, 21, 38, 0.92)'
  };

  const headBarStyle: React.CSSProperties = {
    background: isLight ? '#991b1b' : '#b91c1c',
    color: '#ffffff'
  };

  return (
    <div
      style={{
        width: '540px',
        fontFamily: '"Noto Sans TC", "Microsoft JhengHei", sans-serif',
        background: isLight
          ? '#ffffff'
          : 'linear-gradient(180deg, #090e1c 0%, #12182d 55%, #070b15 100%)',
        color: isLight ? '#0f172a' : '#f8fafc',
        border: isLight ? '4px solid #991b1b' : '3px solid #ef4444',
        borderRadius: '14px',
        padding: '15px 17px 14px',
        boxSizing: 'border-box'
      }}
    >
      {/* 頁首：敵情研究 ＋ 民國日期 ＋ 專題主副標 */}
      <div className="pb-2" style={{ borderBottom: isLight ? '3px solid #991b1b' : '2px solid #ef4444' }}>
        <div className="flex items-center justify-between text-[13px] font-black">
          <span
            className="px-2 py-0.5 rounded"
            style={{
              background: isLight ? '#fef2f2' : '#7f1d1d',
              color: isLight ? '#991b1b' : '#fecaca',
              border: '1px solid #dc2626'
            }}
          >
            敵情研究・公開共情研析
          </span>
          <span className="font-mono-num" style={{ color: isLight ? '#1e293b' : '#e2e8f0' }}>
            {data.roc_date}
          </span>
        </div>
        <h1
          className="text-[26px] font-black text-center leading-tight mt-2"
          style={{ color: isLight ? '#7f1d1d' : '#ffffff' }}
        >
          {data.topic_title}
        </h1>
        <div
          className="text-[13px] font-bold text-center mt-0.5"
          style={{ color: isLight ? '#334155' : '#fca5a5' }}
        >
          {data.topic_subtitle}
        </div>
      </div>

      {/* 一、國防部公布最新動態（已確認事實 ＋ 大字數據卡） */}
      <div className="mt-3 rounded-xl overflow-hidden" style={boxStyle}>
        <div className="px-3 py-1 text-[14px] font-black flex items-center gap-1.5" style={headBarStyle}>
          <Shield className="w-4 h-4 shrink-0" /> 國防部公布最新動態（已確認公開事實）
        </div>
        <div className="p-2.5 grid grid-cols-12 gap-2.5 items-center">
          <div className="col-span-7 space-y-1.5 text-[12.5px] font-medium leading-snug">
            {data.facts.map((f, idx) => (
              <div key={idx} className="flex items-start gap-1.5">
                <span
                  className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                  style={{ background: isLight ? '#1d4ed8' : '#38bdf8' }}
                />
                <span>{f}</span>
              </div>
            ))}
          </div>

          <div className="col-span-5 space-y-1.5 text-center">
            <div
              className="rounded-lg py-1.5 px-2"
              style={{
                background: isLight ? '#fef2f2' : '#450a0a',
                border: '1.5px solid #dc2626'
              }}
            >
              <div className="font-mono-num text-[26px] font-black leading-none" style={{ color: isLight ? '#991b1b' : '#fca5a5' }}>
                {latest?.aircraft ?? 0}<span className="text-[13px] ml-0.5">架次</span>
              </div>
              <div className="text-[11px] font-bold mt-0.5" style={{ color: isLight ? '#7f1d1d' : '#fecaca' }}>
                最新 06:00 共機（近7日 {data.cur7.aircraft_sum}）
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div
                className="rounded-lg py-1.5 px-1"
                style={{
                  background: isLight ? '#eff6ff' : '#0f294d',
                  border: isLight ? '1.5px solid #2563eb' : '1px solid #38bdf8'
                }}
              >
                <div className="font-mono-num text-[20px] font-black leading-none" style={{ color: isLight ? '#1e3a8a' : '#7dd3fc' }}>
                  {latest?.ships ?? 0}
                </div>
                <div className="text-[10px] font-bold mt-0.5">共艦（艘次）</div>
              </div>
              <div
                className="rounded-lg py-1.5 px-1"
                style={{
                  background: isLight ? '#fffbeb' : '#3b2406',
                  border: isLight ? '1.5px solid #d97706' : '1px solid #f59e0b'
                }}
              >
                <div className="font-mono-num text-[20px] font-black leading-none" style={{ color: isLight ? '#92400e' : '#fde047' }}>
                  {latest?.official_vessels ?? 0}
                </div>
                <div className="text-[10px] font-bold mt-0.5">公務船（艘次）</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 二、近期高架次／專案動態比較表 */}
      <div className="mt-2.5 rounded-xl overflow-hidden" style={boxStyle}>
        <div className="px-3 py-1 text-[14px] font-black flex items-center justify-between" style={headBarStyle}>
          <span className="flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" /> 近 30 日重點通報比較（警戒線 &gt;{data.air_upper_fence} 架次）
          </span>
        </div>
        <div className="p-2.5">
          <table className="w-full text-[12px] border-collapse">
            <thead>
              <tr
                style={{
                  background: isLight ? '#fee2e2' : '#450a0a',
                  color: isLight ? '#7f1d1d' : '#fecaca'
                }}
              >
                <th className="py-1 px-1.5 border font-black text-center" style={{ borderColor: isLight ? '#fca5a5' : '#991b1b' }}>日期</th>
                <th className="py-1 px-1.5 border font-black text-center" style={{ borderColor: isLight ? '#fca5a5' : '#991b1b' }}>共機</th>
                <th className="py-1 px-1.5 border font-black text-center" style={{ borderColor: isLight ? '#fca5a5' : '#991b1b' }}>共艦／公務</th>
                <th className="py-1 px-1.5 border font-black text-left" style={{ borderColor: isLight ? '#fca5a5' : '#991b1b' }}>性質與空域摘要</th>
              </tr>
            </thead>
            <tbody>
              {data.notable_table.slice(0, 4).map((row) => (
                <tr key={row.date} style={{ background: isLight ? '#ffffff' : '#0b1426' }}>
                  <td className="py-1 px-1.5 border font-mono-num font-bold text-center whitespace-nowrap" style={{ borderColor: isLight ? '#fecaca' : '#334155' }}>
                    {row.date}
                  </td>
                  <td
                    className="py-1 px-1.5 border font-mono-num font-black text-center whitespace-nowrap"
                    style={{
                      borderColor: isLight ? '#fecaca' : '#334155',
                      color: row.aircraft > data.air_upper_fence ? '#dc2626' : undefined
                    }}
                  >
                    {row.aircraft}
                  </td>
                  <td className="py-1 px-1.5 border font-mono-num font-bold text-center whitespace-nowrap" style={{ borderColor: isLight ? '#fecaca' : '#334155' }}>
                    {row.ships}／{row.official_vessels}
                  </td>
                  <td className="py-1 px-1.5 border text-[11px] leading-tight" style={{ borderColor: isLight ? '#fecaca' : '#334155' }}>
                    <strong style={{ color: isLight ? '#991b1b' : '#fca5a5' }}>[{row.tag}]</strong> {row.adiz_short}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 三、近期解放軍公開新聞動態 */}
      <div className="mt-2.5 rounded-xl overflow-hidden" style={boxStyle}>
        <div className="px-3 py-1 text-[14px] font-black flex items-center gap-1.5" style={headBarStyle}>
          <Newspaper className="w-4 h-4 shrink-0" /> 解放軍近期公開新聞動態（公開來源彙整）
        </div>
        <div className="p-2.5 space-y-1.5">
          {data.public_news.slice(0, 3).map((item, idx) => (
            <div key={idx} className="flex items-start gap-1.5 leading-snug">
              <span
                className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                style={{ background: isLight ? '#991b1b' : '#f87171' }}
              />
              <div className="min-w-0">
                <div className="text-[13px] font-black" style={{ color: isLight ? '#7f1d1d' : '#fde047' }}>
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

      {/* 四、情報研析｜與已確認事實分列 */}
      <div className="mt-2.5 rounded-xl overflow-hidden" style={boxStyle}>
        <div className="px-3 py-1 text-[14px] font-black flex items-center gap-1.5" style={headBarStyle}>
          <FileSearch className="w-4 h-4 shrink-0" /> 情報研析｜與已確認事實分列
        </div>
        <div className="p-2.5 space-y-1.5 text-[12.5px] font-medium leading-snug">
          {data.analysis.map((line, idx) => (
            <div key={idx} className="flex items-start gap-1.5">
              <span
                className="w-2 h-2 rounded-full mt-1.5 shrink-0"
                style={{ background: isLight ? '#1d4ed8' : '#facc15' }}
              />
              <span>{line}</span>
            </div>
          ))}
        </div>
      </div>

      {/* 頁尾公開來源清單與落款 */}
      <div
        className="mt-2.5 pt-2 flex items-end justify-between gap-2"
        style={{ borderTop: isLight ? '1.5px solid #fca5a5' : '1px solid #475569' }}
      >
        <div className="text-[10px] leading-snug space-y-0.5" style={{ color: isLight ? '#475569' : '#94a3b8' }}>
          {data.sources_list.map((src, i) => (
            <div key={i}>• {src}</div>
          ))}
        </div>
        {showFooter && footerText.trim() && (
          <div
            className="text-[15px] font-black italic tracking-wide shrink-0 px-2.5 py-0.5 rounded"
            style={{
              color: isLight ? '#991b1b' : '#ffffff',
              background: isLight ? '#fef2f2' : '#991b1b',
              border: '1px solid #dc2626'
            }}
          >
            {footerText}
          </div>
        )}
      </div>
    </div>
  );
};
