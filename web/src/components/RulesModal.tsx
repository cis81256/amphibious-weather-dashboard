import React from 'react';
import { X } from 'lucide-react';

interface RulesModalProps {
  open: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-sky-500/35 bg-[#091222] text-slate-200 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-800 flex items-center justify-between bg-[#0c182d]">
          <h3 className="text-base font-bold text-slate-100">天候對敵登陸影響 — 評估判斷標準說明</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs leading-relaxed max-h-[75vh] overflow-y-auto">
          <div>
            <h4 className="font-bold text-sky-300 mb-2">一、三色燈號定義</h4>
            <ul className="space-y-1.5 text-slate-300">
              <li>
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-sky-400 mr-2" />
                <strong className="text-sky-300">藍色（適合登陸）</strong>：海氣象、能見度、側風、潮位與海灘底質均在載具安全作業門檻內，且至少 3 類主力載具可正常作業。
              </li>
              <li>
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-yellow-400 mr-2" />
                <strong className="text-yellow-300">黃色（勉強可以）</strong>：部分天候指標進入警戒區間（中度側風、浪高逼近上限、局部降雨或僅高潮時段／特定載具可行）。
              </li>
              <li>
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-red-400 mr-2" />
                <strong className="text-red-300">紅色（不適合登陸）</strong>：任一關鍵因子觸及紅線（浪高超標、劇烈側風、雷擊警報、低能見度、藻礁／泥灘底質阻絕或水深不足）。
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-sky-300 mb-2">二、側風與潮位吃水運算邏輯</h4>
            <ul className="list-disc pl-5 space-y-1.5 text-slate-300">
              <li>
                <strong>側風分量計算</strong>：依據各段海岸線精確走向與垂直搶灘航向，計算
                <code className="mx-1 px-1.5 py-0.5 rounded bg-slate-800 text-sky-300 font-mono-num">
                  V_cross = 風速 × |sin(風向 − 搶灘航向)|
                </code>
                。桃園—新竹海岸走向約東北—西南，冬季東北季風易形成顯著側風。
              </li>
              <li>
                <strong>潮位與吃水線比對</strong>：比對「近岸基準水深＋當下潮位」與載具最小搶灘水深需求；氣墊登陸艇（LCAC）不受吃水與潮高限制，但對強側風與湧浪高度敏感。
              </li>
              <li>
                <strong>最佳登陸時間窗</strong>：掃描當日 8 個 3 小時時段，綜合可用載具數量、有效浪高、潮位與側風分量選出最有利連續時段。
              </li>
            </ul>
          </div>

          <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3 text-slate-400">
            <strong>資料更新機制</strong>：系統設定每日上午 <span className="font-mono-num text-slate-200">06:00 (UTC+8)</span> 透過 GitHub Actions 自動連線中央氣象署 Open Data API（鄉鎮 3 小時預報、潮汐預報、海象浮標），完成運算後同步寫入 Supabase 資料庫與靜態網頁。
          </div>
        </div>
      </div>
    </div>
  );
};
