import React from 'react';
import type { CandidateNewsItem, IntlNewsCardData, NewsItem } from './types';
import { dedupeAndFillNews, formatCleanSourcesNote } from './newsUtils';
import {
  getIntlNewsTheme,
  type IntlNewsDensity,
  type IntlNewsThemeId
} from './intlNewsThemes';

interface IntlNewsCardTemplateProps {
  data: IntlNewsCardData;
  candidatePools?: {
    intl: CandidateNewsItem[];
    indopac: CandidateNewsItem[];
    strait: CandidateNewsItem[];
  };
  footerText: string;
  showFooter: boolean;
  themeId?: IntlNewsThemeId;
  density?: IntlNewsDensity;
  showMndTable?: boolean;
}

/**
 * 解析民國日期字串（如 "115.12.29.(二)" 或 "115.12.29."）取得：
 * - topDateLabel: "115.12.29."
 * - monthDayTitle: "12月29日"
 */
export function parseIntlCardDateLabels(rocDateWithDay: string): {
  topDateLabel: string;
  monthDayTitle: string;
} {
  const m = String(rocDateWithDay || '').match(/(\d{2,3})\.(\d{1,2})\.(\d{1,2})/);
  if (!m) {
    return {
      topDateLabel: rocDateWithDay || '115.01.01.',
      monthDayTitle: '今日'
    };
  }
  const y = m[1];
  const mo = String(Number(m[2])).padStart(2, '0');
  const d = String(Number(m[3])).padStart(2, '0');
  return {
    topDateLabel: `${y}.${mo}.${d}.`,
    monthDayTitle: `${Number(m[2])}月${Number(m[3])}日`
  };
}

/**
 * 精簡內文字數以維持大字版面俐落（約 2～3 行，確保在 390px 手機免放大閱讀）
 */
function trimBodyForDensity(body: string, maxChars: number): string {
  const clean = String(body || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxChars) return clean;
  const sliced = clean.slice(0, maxChars);
  const lastStop = Math.max(sliced.lastIndexOf('。'), sliced.lastIndexOf('；'), sliced.lastIndexOf('，'));
  if (lastStop >= Math.floor(maxChars * 0.65)) {
    return sliced.slice(0, lastStop + 1);
  }
  return `${sliced.replace(/[，、；：]+$/, '')}…`;
}

export const IntlNewsCardTemplate: React.FC<IntlNewsCardTemplateProps> = ({
  data,
  candidatePools,
  footerText,
  showFooter,
  themeId = 'thunder_cyan',
  density = 'compact_large',
  showMndTable = false
}) => {
  const theme = getIntlNewsTheme(themeId);
  const isCompact = density === 'compact_large';
  const { topDateLabel, monthDayTitle } = parseIntlCardDateLabels(data.roc_date_with_day);

  // 跨區塊與區塊內標題去重＋依版型密度取則數（大字精要 2+2+1 / 完整詳報 3+3+2）
  const intlLimit = isCompact ? 2 : 3;
  const indoLimit = isCompact ? 2 : 3;
  const straitLimit = isCompact ? 1 : 2;
  const analysisLimit = isCompact ? 2 : 4;

  const intlItems = dedupeAndFillNews(data.intl_items, candidatePools?.intl || [], intlLimit, []);
  const usedAfterIntl = intlItems.map((i) => i.title);
  const indopacItems = dedupeAndFillNews(data.indopac_items, candidatePools?.indopac || [], indoLimit, usedAfterIntl);
  const usedAfterIndo = [...usedAfterIntl, ...indopacItems.map((i) => i.title)];
  const straitItems = dedupeAndFillNews(data.strait_items, candidatePools?.strait || [], straitLimit, usedAfterIndo);
  const analysisItems = data.analysis.slice(0, analysisLimit);

  // 手機優先超大字級：大字精要 42px 標 / 33px 文；完整詳報 34px 標 / 27px 文
  const headlineSize = isCompact ? 42 : 34;
  const bodySize = isCompact ? 33 : 27;
  const badgeSize = isCompact ? 42 : 36;
  const bulletSize = isCompact ? 24 : 18;
  const bodyCharCap = isCompact ? 76 : 96;

  const renderBullet = () => {
    if (theme.bulletShape === 'circle') {
      return (
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: `${bulletSize}px`,
            height: `${bulletSize}px`,
            borderRadius: '9999px',
            background: theme.bulletColor,
            flexShrink: 0,
            marginTop: `${Math.round((headlineSize * 1.25 - bulletSize) / 2)}px`
          }}
        />
      );
    }
    if (theme.bulletShape === 'diamond') {
      const sz = Math.round(bulletSize * 0.78);
      return (
        <span
          aria-hidden="true"
          style={{
            display: 'inline-block',
            width: `${sz}px`,
            height: `${sz}px`,
            background: theme.bulletColor,
            transform: 'rotate(45deg)',
            flexShrink: 0,
            marginTop: `${Math.round((headlineSize * 1.25 - sz) / 2)}px`,
            marginLeft: '3px',
            marginRight: '3px'
          }}
        />
      );
    }
    const sq = Math.round(bulletSize * 0.82);
    return (
      <span
        aria-hidden="true"
        style={{
          display: 'inline-block',
          width: `${sq}px`,
          height: `${sq}px`,
          borderRadius: '3px',
          background: theme.bulletColor,
          flexShrink: 0,
          marginTop: `${Math.round((headlineSize * 1.25 - sq) / 2)}px`
        }}
      />
    );
  };

  const renderSection = (title: string, children: React.ReactNode) => (
    <section
      style={{
        background: theme.panelBg,
        border: `3.5px solid ${theme.panelBorder}`,
        borderRadius: `${theme.panelRadius}px`,
        padding: isCompact ? '18px 28px 22px' : '16px 26px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: isCompact ? '16px' : '14px'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            background: theme.badgeBg,
            color: theme.badgeColor,
            fontSize: `${badgeSize}px`,
            fontWeight: 900,
            lineHeight: 1.08,
            letterSpacing: '0.04em',
            padding: theme.badgeSkewed ? '9px 52px 9px 26px' : '8px 34px 8px 22px',
            borderRadius: theme.badgeSkewed ? '10px 6px 6px 10px' : '8px',
            clipPath: theme.badgeSkewed ? 'polygon(0 0, 100% 0, 89% 100%, 0% 100%)' : undefined,
            fontStyle: theme.badgeSkewed ? 'italic' : 'normal',
            whiteSpace: 'nowrap'
          }}
        >
          {title}
        </div>
      </div>
      {children}
    </section>
  );

  const renderNewsItems = (items: NewsItem[]) => (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {items.map((item, idx) => (
        <div
          key={`${item.title}-${idx}`}
          style={{
            paddingTop: idx === 0 ? '2px' : isCompact ? '16px' : '13px',
            paddingBottom: idx === items.length - 1 ? '2px' : isCompact ? '16px' : '13px',
            borderTop: idx === 0 ? 'none' : `2px solid ${theme.dividerColor}`,
            display: 'flex',
            alignItems: 'flex-start',
            gap: '16px'
          }}
        >
          {renderBullet()}
          <div style={{ minWidth: 0, flex: '1 1 auto' }}>
            <div
              style={{
                fontSize: `${headlineSize}px`,
                fontWeight: 900,
                lineHeight: 1.24,
                letterSpacing: '0.01em',
                color: theme.headlineColor
              }}
            >
              {item.title}
            </div>
            <div
              style={{
                fontSize: `${bodySize}px`,
                fontWeight: 700,
                lineHeight: 1.44,
                color: theme.bodyColor,
                marginTop: '6px'
              }}
            >
              {trimBodyForDensity(item.body, bodyCharCap)}
            </div>
          </div>
        </div>
      ))}
    </div>
  );

  const shouldRenderMnd = !isCompact || showMndTable;

  const shortSource = formatCleanSourcesNote(
    [...intlItems, ...indopacItems, ...straitItems],
    shouldRenderMnd || data.mnd_recent_3d.length > 0
  );

  return (
    <article
      style={{
        width: '1080px',
        minWidth: '1080px',
        maxWidth: '1080px',
        boxSizing: 'border-box',
        fontFamily: 'var(--xl-font-sans)',
        backgroundColor: theme.exportBg,
        backgroundImage: `linear-gradient(to right, ${theme.gridColor} 1px, transparent 1px), linear-gradient(to bottom, ${theme.gridColor} 1px, transparent 1px), ${theme.canvasBackground}`,
        backgroundSize: '42px 42px, 42px 42px, 100% 100%',
        padding: '18px 34px 26px',
        display: 'flex',
        flexDirection: 'column',
        gap: isCompact ? '18px' : '16px',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* 頁首：右上斜切民國日期 ＋ 超大單行主標題 */}
      <header
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          paddingBottom: '14px',
          borderBottom: `3px solid ${theme.headerRuleColor}`
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <div
            className="xl-tabular"
            style={{
              background: theme.dateTabBg,
              borderTop: `2.5px solid ${theme.dateTabBorder}`,
              borderRight: `2.5px solid ${theme.dateTabBorder}`,
              borderLeft: `5px solid ${theme.dateTabBorder}`,
              borderBottom: `2.5px solid ${theme.dateTabBorder}`,
              color: theme.dateTabColor,
              fontSize: '30px',
              fontWeight: 900,
              letterSpacing: '0.04em',
              padding: '4px 26px 4px 32px',
              clipPath: 'polygon(10% 0, 100% 0, 100% 100%, 0% 100%)',
              whiteSpace: 'nowrap'
            }}
          >
            {topDateLabel}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
          {theme.headerStyle === 'double_slash' ? (
            <span style={{ display: 'inline-flex', gap: '8px', flexShrink: 0 }} aria-hidden="true">
              <span
                style={{
                  display: 'block',
                  width: '12px',
                  height: '58px',
                  background: theme.headerAccentBar,
                  transform: 'skewX(-18deg)'
                }}
              />
              <span
                style={{
                  display: 'block',
                  width: '12px',
                  height: '58px',
                  background: theme.headerAccentBar,
                  transform: 'skewX(-18deg)'
                }}
              />
            </span>
          ) : (
            <span
              aria-hidden="true"
              style={{
                display: 'block',
                width: '14px',
                height: '62px',
                borderRadius: '3px',
                background: theme.headerAccentBar,
                flexShrink: 0
              }}
            />
          )}

          <h1
            className="xl-tabular"
            style={{
              margin: 0,
              fontSize: '66px',
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: '0.02em',
              color: theme.headerTitleColor,
              whiteSpace: 'nowrap'
            }}
          >
            {monthDayTitle} 國際・軍事新聞
          </h1>
        </div>
      </header>

      {/* 一、國際現勢 */}
      {renderSection('國際現勢', renderNewsItems(intlItems))}

      {/* 二、亞太動態 */}
      {renderSection('亞太動態', renderNewsItems(indopacItems))}

      {/* 三、兩岸軍情 */}
      {renderSection(
        '兩岸軍情',
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {renderNewsItems(straitItems)}

          {shouldRenderMnd && data.mnd_recent_3d.length > 0 && (
            <table
              className="xl-tabular"
              style={{
                width: '100%',
                borderCollapse: 'collapse',
                border: `2px solid ${theme.panelBorder}`,
                background: theme.tableBg,
                textAlign: 'center',
                fontSize: isCompact ? '26px' : '24px'
              }}
            >
              <thead>
                <tr style={{ background: theme.tableHeaderBg, color: theme.tableHeaderColor }}>
                  <th style={{ padding: '10px 12px', border: `1px solid ${theme.dividerColor}`, fontWeight: 900 }}>
                    國防部通報
                  </th>
                  <th style={{ padding: '10px 12px', border: `1px solid ${theme.dividerColor}`, fontWeight: 900 }}>
                    共機
                  </th>
                  <th style={{ padding: '10px 12px', border: `1px solid ${theme.dividerColor}`, fontWeight: 900 }}>
                    共艦
                  </th>
                  <th style={{ padding: '10px 12px', border: `1px solid ${theme.dividerColor}`, fontWeight: 900 }}>
                    公務船
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.mnd_recent_3d.slice(0, 3).map((row) => (
                  <tr key={row.date}>
                    <td
                      style={{
                        padding: '9px 12px',
                        border: `1px solid ${theme.dividerColor}`,
                        fontWeight: 800,
                        color: theme.tableTextColor
                      }}
                    >
                      {row.date}
                    </td>
                    <td
                      style={{
                        padding: '9px 12px',
                        border: `1px solid ${theme.dividerColor}`,
                        fontWeight: 900,
                        color: row.aircraft >= 15 ? theme.tableAlertColor : theme.tableTextColor
                      }}
                    >
                      {row.aircraft} 架次
                    </td>
                    <td
                      style={{
                        padding: '9px 12px',
                        border: `1px solid ${theme.dividerColor}`,
                        fontWeight: 800,
                        color: theme.tableTextColor
                      }}
                    >
                      {row.ships} 艘次
                    </td>
                    <td
                      style={{
                        padding: '9px 12px',
                        border: `1px solid ${theme.dividerColor}`,
                        fontWeight: 800,
                        color: theme.tableTextColor
                      }}
                    >
                      {row.official_vessels} 艘次
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* 四、情報研析 */}
      {renderSection(
        '情報研析',
        <div style={{ display: 'flex', flexDirection: 'column', gap: isCompact ? '14px' : '16px' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {analysisItems.map((item, idx) => (
              <div
                key={`${item.region}-${idx}`}
                style={{
                  paddingTop: idx === 0 ? '2px' : isCompact ? '14px' : '12px',
                  paddingBottom: idx === analysisItems.length - 1 ? '2px' : isCompact ? '14px' : '12px',
                  borderTop: idx === 0 ? 'none' : `2px solid ${theme.dividerColor}`,
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '16px'
                }}
              >
                {renderBullet()}
                <div style={{ minWidth: 0, flex: '1 1 auto' }}>
                  <div
                    style={{
                      fontSize: `${headlineSize}px`,
                      fontWeight: 900,
                      lineHeight: 1.24,
                      color: theme.headlineColor
                    }}
                  >
                    {item.region}
                  </div>
                  <div
                    style={{
                      fontSize: `${bodySize}px`,
                      fontWeight: 700,
                      lineHeight: 1.44,
                      color: theme.bodyColor,
                      marginTop: '5px'
                    }}
                  >
                    {trimBodyForDensity(item.text, bodyCharCap)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {!isCompact && data.judgment && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '18px',
                background: theme.judgmentBg,
                border: `2.5px solid ${theme.judgmentBorder}`,
                borderRadius: '12px',
                padding: '14px 20px'
              }}
            >
              <span
                style={{
                  background: theme.judgmentTagBg,
                  color: theme.judgmentTagColor,
                  fontSize: '28px',
                  fontWeight: 900,
                  padding: '8px 18px',
                  borderRadius: '8px',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                綜合判斷
              </span>
              <span
                style={{
                  fontSize: '28px',
                  fontWeight: 900,
                  lineHeight: 1.4,
                  color: theme.judgmentTextColor
                }}
              >
                {data.judgment}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 頁尾：左下精簡來源 ＋ 右下斜切部隊落款緞帶 */}
      <footer
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '20px',
          paddingTop: '6px'
        }}
      >
        <div
          style={{
            fontSize: '23px',
            fontWeight: 700,
            color: theme.sourceColor,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            flex: '1 1 auto'
          }}
        >
          來源：{shortSource}（{monthDayTitle}彙整）
        </div>

        {showFooter && footerText.trim() && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '12px',
              background: theme.footerRibbonBg,
              borderTop: `2.5px solid ${theme.footerRibbonBorder}`,
              borderBottom: `2.5px solid ${theme.footerRibbonBorder}`,
              borderRight: `2.5px solid ${theme.footerRibbonBorder}`,
              borderLeft: `14px solid ${theme.footerRibbonAccent}`,
              padding: '8px 28px 8px 22px',
              transform: 'skewX(-14deg)',
              flexShrink: 0
            }}
          >
            <span
              style={{
                display: 'inline-block',
                transform: 'skewX(14deg)',
                fontSize: '36px',
                fontWeight: 900,
                letterSpacing: '0.06em',
                color: theme.footerRibbonColor,
                whiteSpace: 'nowrap',
                fontStyle: 'italic'
              }}
            >
              {footerText.trim()}
            </span>
          </div>
        )}
      </footer>
    </article>
  );
};
