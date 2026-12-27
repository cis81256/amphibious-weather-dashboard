import React from 'react';
import type { CandidateNewsItem, IntlNewsCardData } from './types';
import { XunleiCardFooter, XunleiCardHeader, XunleiSectionPanel } from './CardChrome';
import { dedupeAndFillNews, formatRocDateBadge } from './newsUtils';

interface IntlNewsCardTemplateProps {
  data: IntlNewsCardData;
  candidatePools?: {
    intl: CandidateNewsItem[];
    indopac: CandidateNewsItem[];
    strait: CandidateNewsItem[];
  };
  footerText: string;
  showFooter: boolean;
}

export const IntlNewsCardTemplate: React.FC<IntlNewsCardTemplateProps> = ({
  data,
  candidatePools,
  footerText,
  showFooter
}) => {
  const dateBadge = formatRocDateBadge(data.roc_date_with_day);

  // 渲染前跨區塊與區塊內標題去重＋精簡內文，避免相同報導重複出現或內文重貼標題
  const intlItems = dedupeAndFillNews(data.intl_items, candidatePools?.intl || [], 3, []);
  const usedAfterIntl = intlItems.map((i) => i.title);
  const indopacItems = dedupeAndFillNews(data.indopac_items, candidatePools?.indopac || [], 3, usedAfterIntl);
  const usedAfterIndo = [...usedAfterIntl, ...indopacItems.map((i) => i.title)];
  const straitItems = dedupeAndFillNews(data.strait_items, candidatePools?.strait || [], 2, usedAfterIndo);

  const renderNewsList = (items: typeof intlItems) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {items.map((item, idx) => (
        <div key={`${item.title}-${idx}`} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
          <span className="xl-square-bullet" />
          <div style={{ minWidth: 0, flex: '1 1 auto' }}>
            <div style={{ fontSize: '25px', fontWeight: 900, lineHeight: 1.32, color: 'var(--xl-accent-yellow)' }}>
              {item.title}
            </div>
            <div style={{ fontSize: '21px', fontWeight: 500, lineHeight: 1.48, color: 'var(--xl-text-secondary)', marginTop: '4px' }}>
              {item.body}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <article className="xl-canvas">
      <XunleiCardHeader
        kicker={`每日國際防務情資・${data.date_range_label}`}
        title="國際軍事新聞"
        dateBadge={dateBadge}
        titleFontSize={52}
      />

      {/* 一、國際現勢 */}
      <XunleiSectionPanel badge="一、國際現勢" meta="歐美／俄烏／中東">
        {renderNewsList(intlItems)}
      </XunleiSectionPanel>

      {/* 二、亞太動態 */}
      <XunleiSectionPanel badge="二、亞太動態" meta="印太盟國／美日韓菲">
        {renderNewsList(indopacItems)}
      </XunleiSectionPanel>

      {/* 三、兩岸軍情（國防部每日 06:00 統計表 ＋ 兩岸重點） */}
      <XunleiSectionPanel badge="三、兩岸軍情" meta="國防部每日 06:00 公布">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          <table
            className="xl-tabular"
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              border: '1.5px solid var(--xl-panel-border)',
              background: 'var(--xl-panel-bg-deep)',
              textAlign: 'center',
              fontSize: '22px'
            }}
          >
            <thead>
              <tr style={{ background: 'rgba(42, 75, 124, 0.55)', color: 'var(--xl-text-primary)' }}>
                <th style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontWeight: 900 }}>通報日期</th>
                <th style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontWeight: 900 }}>共機</th>
                <th style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontWeight: 900 }}>共艦</th>
                <th style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontWeight: 900 }}>公務船</th>
              </tr>
            </thead>
            <tbody>
              {data.mnd_recent_3d.slice(0, 3).map((row) => (
                <tr key={row.date}>
                  <td style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontWeight: 700, color: 'var(--xl-text-secondary)' }}>
                    {row.date}
                  </td>
                  <td
                    style={{
                      padding: '10px 14px',
                      border: '1px solid var(--xl-panel-border)',
                      fontWeight: 900,
                      color: row.aircraft >= 15 ? '#f87171' : 'var(--xl-text-primary)'
                    }}
                  >
                    {row.aircraft} 架次
                  </td>
                  <td style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontWeight: 800, color: 'var(--xl-text-primary)' }}>
                    {row.ships} 艘次
                  </td>
                  <td style={{ padding: '10px 14px', border: '1px solid var(--xl-panel-border)', fontWeight: 800, color: 'var(--xl-text-primary)' }}>
                    {row.official_vessels} 艘次
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {renderNewsList(straitItems)}
        </div>
      </XunleiSectionPanel>

      {/* 四、情報研析與綜合判斷 */}
      <XunleiSectionPanel badge="四、情報研析" meta="情勢評估與綜合判斷">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {data.analysis.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', fontSize: '21px', lineHeight: 1.48 }}>
                <span className="xl-square-bullet" />
                <div>
                  <strong style={{ color: 'var(--xl-accent-yellow)', fontWeight: 900 }}>{item.region}：</strong>
                  <span style={{ color: 'var(--xl-text-primary)', fontWeight: 500 }}>{item.text}</span>
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '20px',
              background: 'rgba(200, 30, 43, 0.18)',
              border: '2px solid var(--xl-alert-red)',
              borderRadius: '8px',
              padding: '16px 20px'
            }}
          >
            <span
              style={{
                background: 'var(--xl-alert-red)',
                color: '#F8FAFC',
                fontSize: '24px',
                fontWeight: 900,
                padding: '8px 18px',
                borderRadius: '6px',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              綜合判斷
            </span>
            <span style={{ fontSize: '23px', fontWeight: 900, lineHeight: 1.42, color: 'var(--xl-accent-yellow)' }}>
              {data.judgment}
            </span>
          </div>
        </div>
      </XunleiSectionPanel>

      <XunleiCardFooter
        sourceText="資料來源：國防部官網、USNI News、Defense News、Breaking Defense、公開媒體彙整"
        footerText={footerText}
        showFooter={showFooter}
      />
    </article>
  );
};
