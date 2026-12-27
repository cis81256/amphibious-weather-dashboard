import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import './cards/xunleiCards.css';
import { DailyCardsStudio } from './cards/DailyCardsStudio';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#060b14] text-slate-100">
      <DailyCardsStudio />
    </div>
  </React.StrictMode>
);
