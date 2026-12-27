import React from 'react';
import { BookOpenCheck, Scale } from 'lucide-react';
import type { OsintSnapshot } from './types';

interface OsintMethodologyProps {
  snapshot: OsintSnapshot;
}

export const OsintMethodology: React.FC<OsintMethodologyProps> = ({ snapshot }) => {
  return (
    <section className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-4 print-surface print-break-avoid">
      <div className="flex items-center gap-2">
        <BookOpenCheck className="w-4 h-4 text-sky-400 shrink-0" />
        <h2 className="text-sm sm:text-base font-bold text-white">
          作業安全上限、統計判讀方式與資料來源說明
        </h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="space-y-2.5 min-w-0">
          <h3 className="font-bold text-slate-200 flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-sky-400 shrink-0" />
            北部 5 大要點・作業安全上限（單項超標即判不宜）
          </h3>
          <p className="text-slate-400 leading-relaxed">
            只要任一關鍵海氣象條件超過載具可承受上限（例如兩棲浪高逾 2.0m），即直接判定為「低度警戒／超限不宜（藍燈）」，不會因其他條件晴朗而被平均分稀釋。
          </p>

          {/* 手機版 100% 滿寬卡片 */}
          <div className="block sm:hidden space-y-2">
            <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-2.5 space-y-1">
              <div className="font-bold text-white">北部兩棲灘頭（海湖、八里、觀音）</div>
              <div className="text-blue-200">
                <strong>低度警戒（藍燈 ≤ 25）：</strong>浪高 ≥ 2.0 m、陣風 ≥ 17 m/s 或時雨量 ≥ 10 mm
              </div>
              <div className="text-yellow-200">
                <strong>中度警戒（黃燈 ≤ 58）：</strong>浪高 ≥ 1.4 m、陣風 ≥ 12.5 m/s 或乾潮低水位（&lt; 25–30%）
              </div>
            </div>
            <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-2.5 space-y-1">
              <div className="font-bold text-white">北部空降／機降要點（林口台地、桃園機場）</div>
              <div className="text-blue-200">
                <strong>低度警戒（藍燈 ≤ 25）：</strong>能見度 &lt; 1,200–1,500 m、陣風 ≥ 16–18 m/s 或降雨 ≥ 8–10 mm
              </div>
              <div className="text-yellow-200">
                <strong>中度警戒（黃燈 ≤ 58）：</strong>能見度 &lt; 3,500–4,000 m、陣風 ≥ 11.5–13 m/s 或低雲 ≥ 80–85%
              </div>
            </div>
          </div>

          {/* 電腦版表格 */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="py-1.5 pr-2">北部要點類型</th>
                  <th className="py-1.5 px-2 text-blue-300">低度警戒（藍燈 ≤ 25）</th>
                  <th className="py-1.5 pl-2 text-yellow-300">中度警戒（黃燈 ≤ 58；未受限則紅燈高度警戒）</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                <tr>
                  <td className="py-2 pr-2 font-bold text-white">兩棲灘頭（海湖、八里、觀音）</td>
                  <td className="py-2 px-2">浪高 ≥ 2.0 m、陣風 ≥ 17 m/s 或時雨量 ≥ 10 mm</td>
                  <td className="py-2 pl-2">浪高 ≥ 1.4 m、陣風 ≥ 12.5 m/s 或乾潮低水位（&lt; 25–30%）</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-bold text-white">空降／機降（林口台地、桃園機場）</td>
                  <td className="py-2 px-2">能見度 &lt; 1,200–1,500 m、陣風 ≥ 16–18 m/s 或降雨 ≥ 8–10 mm</td>
                  <td className="py-2 pl-2">能見度 &lt; 3,500–4,000 m、陣風 ≥ 11.5–13 m/s 或低雲 ≥ 80–85%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2.5 min-w-0">
          <h3 className="font-bold text-slate-200">公開資料來源與統計判讀方式</h3>
          <ul className="space-y-2 text-slate-300 leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-white">共軍動態來源：</strong>
              {snapshot.provenance_summary.strait_ledger.label}，本系統完全不使用示範資料。
            </li>
            <li>
              <strong className="text-white">平時常態區間與異常警戒線：</strong>
              系統自動取近 30 日共機／共艦數字的中間 50% 作為「平時常態區間」，當單日數字大幅超出該區間（統計四分位距上界）即標記紅柱警示，幫助辨別是「平常巡邏」還是「明顯升溫」。
            </li>
            <li>
              <strong className="text-white">即時海氣象與航空報文：</strong>
              {snapshot.provenance_summary.weather_and_marine.label}；{snapshot.provenance_summary.aviation_metar_taf.label}。
            </li>
            <li>
              <strong className="text-white">中央氣象署連動：</strong>
              {snapshot.cwa_status.note}
            </li>
          </ul>
        </div>
      </div>

      <footer className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <span>
          免責聲明：本網站僅彙整國防部、中央氣象署及公開氣象資料作為研究參考，非官方網站；海氣象達高度警戒僅代表自然環境適宜，不等同於實際軍事意圖或行動預測。
        </span>
        <span className="font-mono-num shrink-0">最後同步：{snapshot.sync_cutoff_label}</span>
      </footer>
    </section>
  );
};
