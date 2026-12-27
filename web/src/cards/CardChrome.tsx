import React from 'react';

/**
 * 迅雷戰情風格：雙紅斜線裝飾 //
 */
export const XunleiSlashes: React.FC<{ small?: boolean }> = ({ small = false }) => (
  <span className="xl-slashes" aria-hidden="true">
    <span className={small ? 'xl-slash xl-slash--sm' : 'xl-slash'} />
    <span className={small ? 'xl-slash xl-slash--sm' : 'xl-slash'} />
  </span>
);

/**
 * 共用 Header 標題列：左側雙紅斜線 // + 永不換行主標題 + 右上角銳角民國日期徽章
 */
export const XunleiCardHeader: React.FC<{
  kicker?: string;
  title: string;
  dateBadge: string;
  titleFontSize?: number;
}> = ({ kicker, title, dateBadge, titleFontSize }) => (
  <header className="xl-header">
    <div className="xl-header-left">
      <XunleiSlashes />
      <div className="xl-title-group">
        {kicker && <div className="xl-kicker">{kicker}</div>}
        <h1 className="xl-title" style={titleFontSize ? { fontSize: `${titleFontSize}px` } : undefined}>
          {title}
        </h1>
      </div>
    </div>
    <div className="xl-date-badge">{dateBadge}</div>
  </header>
);

/**
 * 共用區塊外框＋左紅右斜切 Section Badge（clip-path）＋安全右側副標
 */
export const XunleiSectionPanel: React.FC<{
  badge: string;
  meta?: string;
  children: React.ReactNode;
}> = ({ badge, meta, children }) => (
  <section className="xl-panel">
    <div className="xl-panel-head">
      <div className="xl-section-badge">{badge}</div>
      {meta && <div className="xl-panel-meta">{meta}</div>}
    </div>
    <div className="xl-panel-body">{children}</div>
  </section>
);

/**
 * 共用 Footer 落款：左下精簡單行資料來源 + 右下固定「// 迅雷部隊關心您」
 */
export const XunleiCardFooter: React.FC<{
  sourceText: string;
  footerText: string;
  showFooter: boolean;
}> = ({ sourceText, footerText, showFooter }) => (
  <footer className="xl-footer">
    <div className="xl-source-line">{sourceText}</div>
    {showFooter && footerText.trim() && (
      <div className="xl-brand-sign">
        <XunleiSlashes small />
        <span className="xl-brand-text">{footerText.trim()}</span>
      </div>
    )}
  </footer>
);
