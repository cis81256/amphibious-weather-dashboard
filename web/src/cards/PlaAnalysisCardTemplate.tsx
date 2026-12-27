import React from 'react';
import type { CandidateNewsItem, PlaAnalysisCardData } from './types';
import { XunleiCardFooter, XunleiCardHeader, XunleiSectionPanel } from './CardChrome';
import { dedupeAndFillNews, formatRocDateBadge } from './newsUtils';

interface PlaAnalysisCardTemplateProps {
  data: PlaAnalysisCardData;
  candidatePool?: CandidateNewsItem[];
  footerText: string;
  showFooter: boolean;
}

export const PlaAnalysisCardTemplate: React.FC<PlaAnalysisCardTemplateProps> = ({
  data,
  candidatePool,
  footerText,
  showFooter
}) => {
  const latest = data.latest_mnd;
  const wdMatch = data.topic_subtitle.match(/\(([^)]+)\)/);
  const dateBadge = formatRocDateBadge(data.roc_date, wdMatch?.[1]);
  const publicNews = dedupeAndFillNews(data.public_news, candidatePool || [], 3, []);

  return (
    <article className="xl-canvas">
      <XunleiCardHeader
        kicker={`敵情研究專題・${data.topic_subtitle}`}
        title={data.topic_title}
        dateBadge={dateBadge}
        titleFontSize={44}
      />

      {/* 一、國防部公布最新動態（已確認事實 ＋ 大字數據卡） */}
      <XunleiSectionPanel badge="一、國防部公布最新動態" meta="已確認公開事實">
        <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: '22px', alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
            {data.facts.map((fact, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', fontSize: '21px', lineHeight: 1.46, color: 'var(--xl-text-primary)' }}>
                <span className="xl-square-bullet" />
                <span>{fact}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', textAlign: 'center' }}>
            <div
              style={{
                background: 'rgba(200, 30, 43, 0.2)',
                border: '2px solid var(--xl-alert-red)',
                borderRadius: '8px',
                padding: '16px 14px'
              }}
            >
              <div className="xl-tabular" style={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: '6px' }}>
                <span style={{ fontSize: '54px', fontWeight: 900, lineHeight: 1, color: 'var(--xl-accent-yellow)' }}>
                  {latest?.aircraft ?? 0}
                </span>
                <span style={{ fontSize: '24px', fontWeight: 800, color: '#F8FAFC' }}>架次</span>
              </div>
              <div className="xl-tabular" style={{ fontSize: '18px', fontWeight: 700, color: '#fecaca', marginTop: '6px' }}>
                最新 06:00 共機（近 7 日累計 {data.cur7.aircraft_sum}）
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div
                style={{
                  background: 'var(--xl-panel-bg-deep)',
                  border: '1px solid var(--xl-panel-border)',
                  borderRadius: '8px',
                  padding: '12px 10px'
                }}
              >
                <div className="xl-tabular" style={{ fontSize: '38px', fontWeight: 900, lineHeight: 1.05, color: '#38bdf8' }}>
                  {latest?.ships ?? 0}
                </div>
                <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--xl-text-secondary)', marginTop: '4px' }}>
                  共艦（艘次）
                </div>
              </div>
              <div
                style={{
                  background: 'var(--xl-panel-bg-deep)',
                  border: '1px solid var(--xl-panel-border)',
                  borderRadius: '8px',
                  padding: '12px 10px'
                }}
              >
                <div className="xl-tabular" style={{ fontSize: '38px', fontWeight: 900, lineHeight: 1.05, color: 'var(--xl-accent-yellow)' }}>
                  {latest?.official_vessels ?? 0}
                </div>
                <div style={{ fontSize: '17px', fontWeight: 700, color: 'var(--xl-text-secondary)', marginTop: '4px' }}>
                  公務船（艘次）
                </div>
              </div>
            </div>
          </div>
        </div>
      </XunleiSectionPanel>

      {/* 二、近 30 日重點通報比較 */}
      <XunleiSectionPanel badge="二、近 30 日重點通報比較" meta={`30 日警戒線 > ${data.air_upper_fence} 架次`}>
        <table
          className="xl-tabular"
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            border: '1.5px solid var(--xl-panel-border)',
            background: 'var(--xl-panel-bg-deep)',
            fontSize: '20px'
          }}
        >
          <thead>
            <tr style={{ background: 'rgba(42, 75, 124, 0.55)', color: 'var(--xl-text-primary)' }}>
              <th style={{ padding: '10px 12px', border: '1px solid var(--xl-panel-border)', fontWeight: 900, width: '11%' }}>日期</th>
              <th style={{ padding: '10px 12px', border: '1px solid var(--xl-panel-border)', fontWeight: 900, width: '11%' }}>共機</th>
              <th style={{ padding: '10px 12px', border: '1px solid var(--xl-panel-border)', fontWeight: 900, width: '16%' }}>共艦／公務</th>
              <th style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontWeight: 900, textAlign: 'left' }}>性質與空域摘要</th>
            </tr>
          </thead>
          <tbody>
            {data.notable_table.slice(0, 4).map((row) => (
              <tr key={row.date}>
                <td style={{ padding: '10px 12px', border: '1px solid var(--xl-panel-border)', textAlign: 'center', fontWeight: 700, color: 'var(--xl-text-secondary)', whiteSpace: 'nowrap' }}>
                  {row.date}
                </td>
                <td
                  style={{
                    padding: '10px 12px',
                    border: '1px solid var(--xl-panel-border)',
                    textAlign: 'center',
                    fontWeight: 900,
                    color: row.aircraft > data.air_upper_fence ? '#f87171' : 'var(--xl-text-primary)',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {row.aircraft}
                </td>
                <td style={{ padding: '10px 12px', border: '1px solid var(--xl-panel-border)', textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {row.ships}／{row.official_vessels}
                </td>
                <td style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontSize: '19px', lineHeight: 1.4, color: 'var(--xl-text-secondary)' }}>
                  <strong style={{ color: 'var(--xl-accent-yellow)' }}>[{row.tag}]</strong> {row.adiz_short}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </XunleiSectionPanel>

      {/* 三、解放軍近期公開新聞動態 */}
      <XunleiSectionPanel badge="三、解放軍近期公開動態" meta="公開來源彙整">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
          {publicNews.map((item, idx) => (
            <div key={`${item.title}-${idx}`} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
              <span className="xl-square-bullet" />
              <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                <div style={{ fontSize: '24px', fontWeight: 900, lineHeight: 1.32, color: 'var(--xl-accent-yellow)' }}>
                  {item.title}
                </div>
                <div style={{ fontSize: '20px', fontWeight: 500, lineHeight: 1.46, color: 'var(--xl-text-secondary)', marginTop: '4px' }}>
                  {item.body}
                </div>
              </div>
            </div>
          ))}
        </div>
      </XunleiSectionPanel>

      {/* 四、情報研析｜與已確認事實分列 */}
      <XunleiSectionPanel badge="四、情報研析" meta="與已確認事實分列">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '13px' }}>
          {data.analysis.map((line, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', fontSize: '21px', fontWeight: 500, lineHeight: 1.48, color: 'var(--xl-text-primary)' }}>
              <span className="xl-square-bullet" />
              <span>{line}</span>
            </div>
          ))}
        </div>
      </XunleiSectionPanel>

      <XunleiCardFooter
        sourceText="公開來源：中華民國國防部官網、解放軍及印太防務公開新聞彙整（非機密情資）"
        footerText={footerText}
        showFooter={showFooter}
      />
    </article>
  );
};
