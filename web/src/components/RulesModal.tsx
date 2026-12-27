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
        className="w-full max-w-2xl rounded-xl border border-sky-500/35 bg-[#091222] text-slate-100 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-[#0c182d]">
          <h3 className="text-lg font-bold text-white">評估判斷標準說明</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-sm sm:text-base leading-relaxed max-h-[75vh] overflow-y-auto">
          <div>
            <h4 className="font-bold text-sky-300 mb-2">一、三色燈號意義（軍用紅藍威脅配色）</h4>
            <ul className="space-y-2 text-slate-200">
              <li>
                <span className="inline-block w-3 h-3 rounded-full bg-red-500 mr-2" />
                <strong className="text-red-300">紅色（適宜登陸）</strong>：風速、浪高、側風、潮位與海灘底質均有利於敵兩棲登陸，屬高警戒狀態。
              </li>
              <li>
                <span className="inline-block w-3 h-3 rounded-full bg-yellow-400 mr-2" />
                <strong className="text-yellow-300">黃色（勉可登陸）</strong>：部分天候偏差（如中浪、側風偏強），僅限特定載具或高潮時段可行。
              </li>
              <li>
                <span className="inline-block w-3 h-3 rounded-full bg-blue-500 mr-2" />
                <strong className="text-blue-300">藍色（不宜登陸）</strong>：浪高超標、強側風、雷擊、藻礁／泥灘阻絕或水深不足，自然條件對防衛有利。
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-bold text-sky-300 mb-2">二、判斷依據（新竹鹽港溪—宜蘭東澳南溪 21 段）</h4>
            <ul className="list-disc pl-5 space-y-2 text-slate-200">
              <li>
                <strong>側風影響</strong>：依全區 21 段海岸順時針水際線法向量與當日風向計算橫向側風（涵蓋新竹、桃園、林口八里、北海岸、基隆東北角與宜蘭東澳）。
              </li>
              <li>
                <strong>潮位、吃水與漲退潮相位</strong>：比對各載具吃水線高度與當日有效水深，並額外檢核「急退潮坐灘風險」（LST/LCU 未來 3 小時潮降逾 0.5m）、海灘緩坡提前觸底風險（坡度緩於 1:60）及兩棲戰車低潮泥灘裸露陷車風險；氣墊艇與水橋級駁船不受一般水深限制，但高度受大浪與強側風影響。
              </li>
              <li>
                <strong>每日自動更新</strong>：系統每天上午 <strong className="font-mono-num text-white">06:00</strong> 自動連線中央氣象署更新最新評估。
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
