import React from 'react';
import { ShieldCheck, Activity, CheckCircle2, AlertTriangle, Eye } from 'lucide-react';
import type { OsintSnapshot } from './types';

interface OsintIWBoardProps {
  snapshot: OsintSnapshot;
}

/**
 * 首頁用：共軍異常徵候預警表（6 項防務預警指標，即時連動國防部公告）
 */
export const OsintWarningIndicators: React.FC<OsintIWBoardProps> = ({ snapshot }) => {
  return (
    <section className="app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3.5 print-surface print-break-avoid">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Activity className="w-4 h-4 text-sky-400 shrink-0" />
          <h2 className="text-sm sm:text-base font-bold text-white truncate">
            共軍異常徵候預警表（防務預警指標）
          </h2>
        </div>
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 shrink-0">
          驅動風險矩陣縱軸
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {snapshot.iw_indicators.map((item) => {
          const isTriggered = item.status === 'triggered';
          const isWatch = item.status === 'watch';
          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 print-subsurface ${
                isTriggered
                  ? 'bg-red-950/40 border-red-500/45'
                  : isWatch
                    ? 'bg-amber-950/30 border-amber-500/35'
                    : 'bg-[#0d182d] border-slate-700/70'
              }`}
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num text-[11px] font-bold text-slate-400">
                    {item.code}・{item.category}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                      isTriggered
                        ? 'bg-red-600 text-white'
                        : isWatch
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
                          : 'bg-blue-500/20 text-blue-200 border border-blue-400/40'
                    }`}
                  >
                    {isTriggered ? (
                      <AlertTriangle className="w-3 h-3" />
                    ) : isWatch ? (
                      <Eye className="w-3 h-3" />
                    ) : (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    {item.status_label}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-white leading-snug">{item.title}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{item.latest_observation}</p>
              </div>

              <div className="pt-2 border-t border-slate-800 space-y-1 text-[11px] text-slate-400">
                <div>
                  <strong className="text-slate-200">警戒條件：</strong>
                  {item.trigger_rule}
                </div>
                <div>
                  <strong className="text-slate-200">資料依據：</strong>
                  {item.evidence_ref}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

/**
 * 兵力與判讀說明分頁用：共軍東部戰區主要兵力概況 ＋ 國軍防衛研判五大檢核重點
 */
export const OsintForceBrief: React.FC<OsintIWBoardProps> = ({ snapshot }) => {
  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 w-full max-w-full min-w-0 print-break-avoid">
      <div className="lg:col-span-7 app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3 print-surface">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              共軍東部戰區主要兵力概況（公開研究）
            </h2>
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-semibold shrink-0">
            長期背景常數
          </span>
        </div>

        {/* 手機版 100% 滿寬兵力卡片 */}
        <div className="block sm:hidden space-y-2">
          {snapshot.red_team.orbat.map((row) => (
            <div key={row.unit} className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-2.5 space-y-1 text-xs">
              <div className="font-bold text-white">{row.unit}</div>
              <div className="text-sky-300 font-medium">{row.role}</div>
              <div className="text-slate-300 leading-relaxed">{row.public_scale}</div>
              <div className="text-[11px] text-slate-500">出處：{row.source}</div>
            </div>
          ))}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-700 text-slate-400">
                <th className="py-2 pr-3 font-semibold">單位</th>
                <th className="py-2 px-2 font-semibold">主要任務</th>
                <th className="py-2 pl-2 font-semibold">公開兵力規模與資料出處</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {snapshot.red_team.orbat.map((row) => (
                <tr key={row.unit}>
                  <td className="py-2.5 pr-3 font-bold text-white align-top whitespace-nowrap">{row.unit}</td>
                  <td className="py-2.5 px-2 text-slate-300 align-top whitespace-nowrap">{row.role}</td>
                  <td className="py-2.5 pl-2 text-slate-300 leading-relaxed">
                    <div>{row.public_scale}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">出處：{row.source}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="lg:col-span-5 app-widget rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3 print-surface">
        <h2 className="text-sm sm:text-base font-bold text-white">國軍防衛研判五大檢核重點</h2>
        <div className="space-y-2">
          {snapshot.red_team.defensive_checklist.map((item) => (
            <div key={item.dimension} className="rounded-lg bg-[#0d182d] border border-slate-700/70 p-2.5 print-subsurface">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-300">{item.dimension}</span>
                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 shrink-0">
                  {item.status}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">{item.summary}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] text-slate-400 bg-[#0d182d] rounded-lg p-2.5 border border-slate-800 leading-relaxed print-subsurface">
          {snapshot.red_team.disclaimer}
        </p>
      </div>
    </section>
  );
};
