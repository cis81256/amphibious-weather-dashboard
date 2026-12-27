import React from 'react';
import { BookOpenCheck, Scale } from 'lucide-react';
import type { OsintSnapshot } from './types';

interface OsintMethodologyProps {
  snapshot: OsintSnapshot;
}

export const OsintMethodology: React.FC<OsintMethodologyProps> = ({ snapshot }) => {
  return (
    <section
      id="osint-methodology"
      className="scroll-mt-24 rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-4 space-y-4 print-surface print-break-avoid"
    >
      <div className="flex items-center gap-2">
        <BookOpenCheck className="w-4 h-4 text-sky-400" />
        <h2 className="text-sm sm:text-base font-bold text-white">物理硬門檻（Hard Gates）、來源口徑與免責聲明</h2>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="space-y-2">
          <h3 className="font-bold text-slate-200 flex items-center gap-1.5">
            <Scale className="w-4 h-4 text-sky-400" />
            一票否決硬門檻規則（取代純加權平均）
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-700 text-slate-400">
                  <th className="py-1.5 pr-2">任務類型</th>
                  <th className="py-1.5 px-2 text-blue-300">硬門檻否決（藍燈 ≤ 25・不宜登陸）</th>
                  <th className="py-1.5 pl-2 text-yellow-300">警戒封頂（黃燈 ≤ 58・勉可登陸；無受限則紅燈適宜）</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 text-slate-300">
                <tr>
                  <td className="py-2 pr-2 font-bold text-white">兩棲登陸（北＋恆春 6 點）</td>
                  <td className="py-2 px-2">浪高 ≥ 1.8–2.0 m、陣風 ≥ 15.5–17 m/s 或時雨量 ≥ 10 mm</td>
                  <td className="py-2 pl-2">浪高 ≥ 1.3–1.4 m、陣風 ≥ 11–12.5 m/s 或乾潮低水位（&lt; 20–30%）</td>
                </tr>
                <tr>
                  <td className="py-2 pr-2 font-bold text-white">空降／機降（林口／桃園機場）</td>
                  <td className="py-2 px-2">能見度 &lt; 1,200–1,500 m、陣風 ≥ 16–18 m/s 或降雨 ≥ 8–10 mm</td>
                  <td className="py-2 pl-2">能見度 &lt; 3,500–4,000 m、陣風 ≥ 11.5–13 m/s 或低雲 ≥ 80–85%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="font-bold text-slate-200">資料來源與透明分級</h3>
          <ul className="space-y-1.5 text-slate-300 leading-relaxed list-disc pl-4">
            <li>
              <strong className="text-white">CWA OpenData 共用狀態：</strong>
              {snapshot.cwa_status.note}
            </li>
            <li>
              <strong className="text-white">即時氣象／海象：</strong>
              {snapshot.provenance_summary.weather_and_marine.label}（已補齊八里海岸）。
            </li>
            <li>
              <strong className="text-white">官方航空氣象：</strong>
              {snapshot.provenance_summary.aviation_metar_taf.label}。
            </li>
            <li>
              <strong className="text-white">0600 臺海台帳：</strong>
              {snapshot.provenance_summary.strait_ledger.label}。
            </li>
          </ul>
        </div>
      </div>

      <footer className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <span>
          免責聲明：本平台僅供公開資料分析研究參考，非國防部或任何官方機構網站；環境窗口指標不等同於實際軍事意圖或成敗預測。
        </span>
        <span className="font-mono-num shrink-0">OSINT Sync: {snapshot.generated_at}</span>
      </footer>
    </section>
  );
};
