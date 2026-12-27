import React from 'react';
import type { EnvAxisLevel, IWAxisLevel, OsintSite, OsintSnapshot, TimeSlot } from './types';

interface OsintPrintBriefingProps {
  snapshot: OsintSnapshot;
}

const IW_ROWS: Array<{ level: IWAxisLevel; label: string; sub: string }> = [
  { level: 'high', label: '高度警戒', sub: '多項異常升高' },
  { level: 'elevated', label: '徵候升高', sub: '架次與指標偏高' },
  { level: 'watch', label: '常態偏警', sub: '部分指標持續關注' },
  { level: 'normal', label: '常態基線', sub: '落於平時常態區間' }
];

const ENV_COLS: Array<{ level: EnvAxisLevel; label: string; sub: string }> = [
  { level: 'unfavorable', label: '低度警戒', sub: '不宜登陸／超限受阻' },
  { level: 'marginal', label: '中度警戒', sub: '局部勉可／點位分化' },
  { level: 'favorable', label: '高度警戒', sub: '多點同步適宜登陸' }
];

function alertLabel(status: TimeSlot['status']): string {
  if (status === 'go') return '高度警戒';
  if (status === 'marginal') return '中度警戒';
  return '低度警戒';
}

function alertCellStyle(status: TimeSlot['status']): React.CSSProperties {
  if (status === 'go') {
    return { backgroundColor: '#FDEDEC', color: '#C83228', fontWeight: 700 };
  }
  if (status === 'marginal') {
    return { backgroundColor: '#FFF2CC', color: '#111111', fontWeight: 700 };
  }
  return { backgroundColor: '#D9E8F5', color: '#1B559C', fontWeight: 700 };
}

function iwStatusStyle(status: 'triggered' | 'watch' | 'normal'): React.CSSProperties {
  if (status === 'triggered') {
    return { backgroundColor: '#FDEDEC', color: '#C83228', fontWeight: 700 };
  }
  if (status === 'watch') {
    return { backgroundColor: '#FFF2CC', color: '#111111', fontWeight: 700 };
  }
  return { backgroundColor: '#E2EFDA', color: '#111111', fontWeight: 700 };
}

function siteKeyMetricsText(site: OsintSite): string {
  const m = site.current.metrics;
  if (site.op_type === 'amphibious') {
    const wave = m.wave_height_m !== null ? `${m.wave_height_m.toFixed(2)}m` : '—';
    const tide = m.tide_rel !== null ? `${Math.round(m.tide_rel * 100)}%` : '—';
    return `浪高 ${wave}／陣風 ${m.gust_ms}m/s／相對潮位 ${tide}／降雨 ${m.precip_mm}mm`;
  }
  const vis = m.visibility_m >= 10000 ? '≥10km' : `${(m.visibility_m / 1000).toFixed(1)}km`;
  return `能見度 ${vis}／陣風 ${m.gust_ms}m/s／低雲 ${m.low_cloud_pct}%／降雨 ${m.precip_mm}mm`;
}

function PageHeader({
  title,
  pageNo,
  totalPages,
  cutoffLabel
}: {
  title: string;
  pageNo: number;
  totalPages: number;
  cutoffLabel: string;
}) {
  return (
    <header className="ob-header">
      <div className="ob-classification">無（本件屬一般公務資訊）</div>
      <div className="ob-title-row">
        <h1 className="ob-title">{title}</h1>
        <div className="ob-meta">
          <span>資料截算：{cutoffLabel}</span>
          <span>第 {pageNo} 頁／共 {totalPages} 頁</span>
        </div>
      </div>
      <div className="ob-rule" />
    </header>
  );
}

/**
 * 專供 A4 PDF 列印輸出之公務簡報組件（完全遵循 official-briefing-pptx 規範）：
 * - 純白底色 (#FFFFFF)、零深色背景、零漸層、零陰影、零圓角、零 Emoji
 * - 英數 Arial + 正體中文 DFKai-SB（標楷體），全份字級嚴格 >= 8.5pt
 * - 低飽和度公務機能色票 (#D9E8F5 / #FFF2CC / #FDEDEC / #E2EFDA / #FFFBE6)
 */
export const OsintPrintBriefing: React.FC<OsintPrintBriefingProps> = ({ snapshot }) => {
  const { ledger, risk_matrix, sites, iw_indicators, synchronized_windows } = snapshot;
  const cur7 = ledger.current_7d;
  const prev7 = ledger.prior_7d;
  const base30 = ledger.baseline_30d;
  const recent14 = [...ledger.entries].reverse().slice(0, 14);
  const slotLabels = synchronized_windows.all_slot_labels;
  const northSync = synchronized_windows.north_sync_go;
  const rctpAviation = sites.find((s) => s.aviation)?.aviation ?? null;
  const totalPages = 3;

  return (
    <div className="official-print-doc" aria-label="A4 公務簡報列印版">
      {/* ==================== 第 1 頁：戰情總覽與雙軸風險研判 ==================== */}
      <section className="ob-page">
        <PageHeader
          title="北部地區公開情報與防衛警戒簡報－戰情總覽"
          pageNo={1}
          totalPages={totalPages}
          cutoffLabel={snapshot.sync_cutoff_label}
        />

        {/* 一、近 7 日共軍動態統計表 */}
        <div className="ob-section">
          <h2 className="ob-section-title">
            一、近 7 日共軍動態統計（中華民國國防部每日 06:00 官方公布，統計至 {ledger.latest_date}）
          </h2>
          <table className="ob-table">
            <thead>
              <tr>
                <th style={{ width: '16%' }}>統計項目</th>
                <th style={{ width: '14%', textAlign: 'right' }}>近 7 日累計</th>
                <th style={{ width: '13%', textAlign: 'right' }}>近 7 日日均</th>
                <th style={{ width: '14%', textAlign: 'right' }}>前 7 日累計</th>
                <th style={{ width: '13%', textAlign: 'right' }}>30 日中位數</th>
                <th style={{ width: '15%', textAlign: 'center' }}>平時常態區間</th>
                <th style={{ width: '15%', textAlign: 'right' }}>異常偏高警戒線</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="ob-bold">共機（架次）</td>
                <td className="ob-num ob-bold">{cur7.aircraft_sum} 架次</td>
                <td className="ob-num">{cur7.aircraft_avg}</td>
                <td className="ob-num">{prev7.aircraft_sum} 架次</td>
                <td className="ob-num">{base30.aircraft.median}</td>
                <td className="ob-center">{base30.aircraft.q1} – {base30.aircraft.q3}</td>
                <td className="ob-num" style={{ color: '#C83228', fontWeight: 700 }}>
                  &gt; {base30.aircraft.upper_fence} 架次
                </td>
              </tr>
              <tr>
                <td className="ob-bold">共艦（艘次）</td>
                <td className="ob-num ob-bold">{cur7.ships_sum} 艘次</td>
                <td className="ob-num">{cur7.ships_avg}</td>
                <td className="ob-num">{prev7.ships_sum} 艘次</td>
                <td className="ob-num">{base30.ships.median}</td>
                <td className="ob-center">{base30.ships.q1} – {base30.ships.q3}</td>
                <td className="ob-num" style={{ color: '#C83228', fontWeight: 700 }}>
                  &gt; {base30.ships.upper_fence} 艘次
                </td>
              </tr>
              <tr>
                <td className="ob-bold">公務船（艘次）</td>
                <td className="ob-num ob-bold">{cur7.official_vessels_sum} 艘次</td>
                <td className="ob-num">{cur7.official_vessels_avg}</td>
                <td className="ob-num">{prev7.official_vessels_sum} 艘次</td>
                <td className="ob-num">{base30.official_vessels.median}</td>
                <td className="ob-center">{base30.official_vessels.q1} – {base30.official_vessels.q3}</td>
                <td className="ob-num" style={{ color: '#C83228', fontWeight: 700 }}>
                  &gt; {base30.official_vessels.upper_fence} 艘次
                </td>
              </tr>
            </tbody>
          </table>

          {ledger.rolling_window_alert?.triggered && (
            <div className="ob-note-box">
              <strong>週期比較提醒：</strong>
              {ledger.rolling_window_alert.message}
            </div>
          )}
        </div>

        {/* 二、雙軸獨立風險矩陣 */}
        <div className="ob-section">
          <h2 className="ob-section-title">二、雙軸獨立風險矩陣（海氣象防衛警戒 × 軍事徵候預警）</h2>
          <table className="ob-table">
            <thead>
              <tr>
                <th style={{ width: '22%' }}>軍事徵候（縱軸）＼海氣象警戒（橫軸）</th>
                {ENV_COLS.map((col) => (
                  <th key={col.level} style={{ width: '26%', textAlign: 'center' }}>
                    <div>{col.label}</div>
                    <div style={{ fontWeight: 400, fontSize: '8.5pt' }}>{col.sub}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {IW_ROWS.map((row) => (
                <tr key={row.level}>
                  <td style={{ backgroundColor: '#F5F6F8' }}>
                    <div className="ob-bold">{row.label}</div>
                    <div style={{ fontSize: '8.5pt', color: '#333333' }}>{row.sub}</div>
                  </td>
                  {ENV_COLS.map((col) => {
                    const isActive =
                      row.level === risk_matrix.iw_axis.level && col.level === risk_matrix.env_axis.level;
                    const bg =
                      row.level === 'high' && col.level === 'favorable'
                        ? '#FDEDEC'
                        : row.level === 'high' || col.level === 'favorable'
                          ? '#FCE4D6'
                          : row.level === 'elevated' || col.level === 'marginal'
                            ? '#FFF2CC'
                            : '#FFFFFF';
                    return (
                      <td
                        key={col.level}
                        className="ob-center"
                        style={{
                          backgroundColor: bg,
                          border: isActive ? '2pt solid #C83228' : undefined,
                          color: isActive ? '#C83228' : '#555555',
                          fontWeight: isActive ? 700 : 400
                        }}
                      >
                        {isActive ? `■ 當前態勢（${row.label} × ${col.label}）` : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ob-summary-box">
            <strong>當日雙軸態勢研判摘要：</strong>
            {risk_matrix.executive_summary}
          </div>
        </div>

        {/* 三、共軍異常徵候預警表 */}
        <div className="ob-section">
          <h2 className="ob-section-title">三、共軍異常徵候預警表（防務預警指標，驅動矩陣縱軸）</h2>
          <table className="ob-table">
            <thead>
              <tr>
                <th style={{ width: '9%' }}>編號</th>
                <th style={{ width: '21%' }}>指標項目</th>
                <th style={{ width: '11%', textAlign: 'center' }}>研判狀態</th>
                <th style={{ width: '37%' }}>最新觀測摘要</th>
                <th style={{ width: '22%' }}>警戒條件</th>
              </tr>
            </thead>
            <tbody>
              {iw_indicators.map((item) => (
                <tr key={item.id}>
                  <td className="ob-center ob-bold">{item.code}</td>
                  <td>
                    <div className="ob-bold">{item.title}</div>
                    <div style={{ fontSize: '8.5pt', color: '#444444' }}>{item.category}</div>
                  </td>
                  <td className="ob-center" style={iwStatusStyle(item.status)}>
                    {item.status_label}
                  </td>
                  <td>{item.latest_observation}</td>
                  <td style={{ fontSize: '8.5pt' }}>{item.trigger_rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <footer className="ob-footer">
          <span>資料來源：中華民國國防部官網即時軍事動態、Open-Meteo、NOAA 航空氣象（100% 公開即時資料，無示範資料）</span>
          <span>第 1 頁／共 {totalPages} 頁</span>
        </footer>
      </section>

      {/* ==================== 第 2 頁：北部地區重點海灘、空(機)降登陸場警戒偵測 ==================== */}
      <section className="ob-page ob-page-break">
        <PageHeader
          title="北部地區重點海灘、空(機)降登陸場 48 小時警戒偵測"
          pageNo={2}
          totalPages={totalPages}
          cutoffLabel={snapshot.sync_cutoff_label}
        />

        {/* 四、48 小時防衛警戒矩陣表 */}
        <div className="ob-section">
          <h2 className="ob-section-title">
            四、北部 5 大要點 48 小時防衛警戒矩陣表（逐 3 小時 × 作業安全上限）
          </h2>
          <div className="ob-legend-row">
            <span>圖例說明：</span>
            <span className="ob-legend-chip" style={{ backgroundColor: '#FDEDEC', color: '#C83228' }}>
              ■ 高度警戒（適宜登陸）
            </span>
            <span className="ob-legend-chip" style={{ backgroundColor: '#FFF2CC', color: '#111111' }}>
              ■ 中度警戒（條件受限）
            </span>
            <span className="ob-legend-chip" style={{ backgroundColor: '#D9E8F5', color: '#1B559C' }}>
              ■ 低度警戒（超限不宜）
            </span>
          </div>

          <table className="ob-table ob-table-compact">
            <thead>
              <tr>
                <th style={{ width: '13%' }}>北部要點</th>
                {slotLabels.map((lbl) => {
                  const [d, t] = lbl.split(' ');
                  return (
                    <th key={lbl} className="ob-center" style={{ padding: '2pt 1pt', fontSize: '8pt' }}>
                      <div>{d}</div>
                      <div>{t.slice(0, 2)}</div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {sites.map((site) => (
                <tr key={site.id}>
                  <td className="ob-bold" style={{ whiteSpace: 'nowrap' }}>
                    {site.name}
                    <div style={{ fontSize: '8pt', fontWeight: 400, color: '#444444' }}>{site.op_label}</div>
                  </td>
                  {site.slots.map((slot) => (
                    <td
                      key={slot.time_iso}
                      className="ob-center"
                      style={{
                        ...alertCellStyle(slot.status),
                        padding: '3pt 1pt',
                        fontSize: '8.5pt'
                      }}
                    >
                      {slot.veto_triggered ? '超限' : slot.index}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="ob-note-box">
            <strong>北部多點同步高警戒時段彙整（同時 ≥ 2 處達高度警戒）：</strong>
            {northSync.length > 0
              ? `未來 48 小時共 ${northSync.length} 個時段；最早為 ${northSync[0].label}（${northSync[0].sites.join('、')}）。`
              : '未來 48 小時無多點同步高警戒時段。'}
          </div>
        </div>

        {/* 五、北部 5 大要點現況與關鍵海氣象詳情表 */}
        <div className="ob-section">
          <h2 className="ob-section-title">五、北部地區重點海灘、空(機)降登陸場即時警戒與海氣象數值表</h2>
          <table className="ob-table">
            <thead>
              <tr>
                <th style={{ width: '12%' }}>要點名稱</th>
                <th style={{ width: '12%' }}>作戰屬性</th>
                <th style={{ width: '10%', textAlign: 'center' }}>當前警戒</th>
                <th style={{ width: '27%' }}>即時關鍵海氣象數值</th>
                <th style={{ width: '24%' }}>作業安全上限／受限說明</th>
                <th style={{ width: '15%' }}>24h 最高警戒時段</th>
              </tr>
            </thead>
            <tbody>
              {sites.map((site) => {
                const reasonText =
                  site.current.veto_reasons.length > 0
                    ? `超限不宜：${site.current.veto_reasons.join('；')}`
                    : site.current.marginal_reasons.length > 0
                      ? `條件受限：${site.current.marginal_reasons.join('；')}`
                      : '未逾作業安全上限，海氣象條件適宜登陸或空機降。';
                return (
                  <tr key={site.id}>
                    <td className="ob-bold">{site.name}</td>
                    <td>{site.op_label}</td>
                    <td className="ob-center" style={alertCellStyle(site.current.status)}>
                      {alertLabel(site.current.status)}
                    </td>
                    <td>{siteKeyMetricsText(site)}</td>
                    <td style={{ fontSize: '8.5pt' }}>{reasonText}</td>
                    <td style={{ fontSize: '8.5pt' }}>
                      <div className="ob-bold">{site.best_24h_slot.label}</div>
                      <div>{alertLabel(site.best_24h_slot.status)}（指數 {site.best_24h_slot.index}）</div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* 六、桃園國際機場官方航空氣象 */}
        {rctpAviation && (
          <div className="ob-section">
            <h2 className="ob-section-title">
              六、桃園國際機場（{rctpAviation.icao}）即時官方航空氣象報文（NOAA AviationWeather）
            </h2>
            <table className="ob-table">
              <thead>
                <tr>
                  <th style={{ width: '16%' }}>報文類別</th>
                  <th style={{ width: '84%' }}>原始航空氣象報文（{rctpAviation.metar?.flt_cat ?? 'VFR/IFR'}）</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="ob-bold">即時天氣（METAR）</td>
                  <td className="ob-mono">{rctpAviation.metar?.raw || '暫無最新報文'}</td>
                </tr>
                <tr>
                  <td className="ob-bold">機場預報（TAF）</td>
                  <td className="ob-mono">{rctpAviation.taf?.raw || '暫無最新報文'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}

        <footer className="ob-footer">
          <span>註：本表係就自然海氣象條件評估防衛警戒程度，仍須併同第 1 頁軍事徵候指標綜合研判。</span>
          <span>第 2 頁／共 {totalPages} 頁</span>
        </footer>
      </section>

      {/* ==================== 第 3 頁：國防部每日 06:00 共軍動態紀錄與判讀基準 ==================== */}
      <section className="ob-page ob-page-break">
        <PageHeader
          title="國防部每日 06:00 共軍動態紀錄（近 14 日）與判讀基準"
          pageNo={3}
          totalPages={totalPages}
          cutoffLabel={snapshot.sync_cutoff_label}
        />

        {/* 七、國防部每日 06:00 共軍動態統計表 */}
        <div className="ob-section">
          <h2 className="ob-section-title">
            七、國防部每日 06:00 共軍動態紀錄表（近 14 日官方原貌，淡紅底為高於 30 日異常警戒線）
          </h2>
          <table className="ob-table ob-table-compact">
            <thead>
              <tr>
                <th style={{ width: '18%' }}>統計區間（每日 06:00）</th>
                <th style={{ width: '8%', textAlign: 'right' }}>共機</th>
                <th style={{ width: '8%', textAlign: 'right' }}>共艦</th>
                <th style={{ width: '9%', textAlign: 'right' }}>公務船</th>
                <th style={{ width: '14%' }}>重點標記</th>
                <th style={{ width: '43%' }}>國防部公布空域動態原文</th>
              </tr>
            </thead>
            <tbody>
              {recent14.map((row) => (
                <tr
                  key={row.date}
                  style={row.is_aircraft_anomaly ? { backgroundColor: '#FDEDEC' } : undefined}
                >
                  <td style={{ whiteSpace: 'nowrap' }}>{row.interval}</td>
                  <td
                    className="ob-num ob-bold"
                    style={row.is_aircraft_anomaly ? { color: '#C83228' } : undefined}
                  >
                    {row.aircraft}
                  </td>
                  <td className="ob-num">{row.ships}</td>
                  <td className="ob-num">{row.official_vessels}</td>
                  <td style={{ fontSize: '8.5pt', fontWeight: row.event_tag ? 700 : 400 }}>
                    {row.event_tag || (row.is_aircraft_anomaly ? '逾警戒線' : '常態巡弋')}
                  </td>
                  <td style={{ fontSize: '8.5pt' }}>{row.adiz_text}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* 八、作業安全上限與判讀基準 */}
        <div className="ob-section">
          <h2 className="ob-section-title">八、北部要點作業安全上限對照表與公開資料說明</h2>
          <table className="ob-table">
            <thead>
              <tr>
                <th style={{ width: '24%' }}>北部要點類型</th>
                <th style={{ width: '38%' }}>低度警戒／超限不宜（藍燈，分數上限 25）</th>
                <th style={{ width: '38%' }}>中度警戒／條件受限（黃燈，分數上限 58；未受限為高度警戒）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="ob-bold">兩棲灘頭（海湖、八里、觀音）</td>
                <td>浪高 ≥ 2.0m、陣風 ≥ 17m/s 或時雨量 ≥ 10mm</td>
                <td>浪高 ≥ 1.4m、陣風 ≥ 12.5m/s 或乾潮低水位（&lt; 25–30%）</td>
              </tr>
              <tr>
                <td className="ob-bold">空降／機降（林口台地、桃園機場）</td>
                <td>能見度 &lt; 1,200–1,500m、陣風 ≥ 16–18m/s 或降雨 ≥ 8–10mm</td>
                <td>能見度 &lt; 3,500–4,000m、陣風 ≥ 11.5–13m/s 或低雲 ≥ 80–85%</td>
              </tr>
            </tbody>
          </table>

          <div className="ob-summary-box">
            <strong>公開研究免責聲明：</strong>
            本簡報僅彙整中華民國國防部全球資訊網、中央氣象署開放資料平台、Open-Meteo 及 NOAA 公開氣象資料供研究參考，非官方發布文件；海氣象達高度警戒僅代表自然條件適宜，不等同於實際軍事意圖或行動預測。共艦與公務船為每日公布艘次加總，同一艦艇連續數日出現將重複計入。
          </div>
        </div>

        <footer className="ob-footer">
          <span>無（本件屬一般公務資訊）｜產製時間：{snapshot.sync_cutoff_label}</span>
          <span>第 3 頁／共 {totalPages} 頁</span>
        </footer>
      </section>
    </div>
  );
};
