import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  ShieldOff,
  CheckCircle2,
  AlertCircle,
  Waves,
  Wind,
  Eye,
  CloudRain,
  ArrowUpRight
} from 'lucide-react';
import type { OsintSite, OsintSnapshot, TimeSlot } from './types';

interface OsintHeatmapProps {
  snapshot: OsintSnapshot;
  onSelectSite?: (siteId: string) => void;
  onJumpToBeach3D?: (beachId: string) => void;
}

function slotClasses(status: TimeSlot['status'], isSelected: boolean): string {
  const ring = isSelected
    ? 'ring-2 ring-sky-400 ring-offset-1 ring-offset-[#0a1324] scale-105 z-10'
    : 'hover:brightness-115';
  if (status === 'go') {
    return `bg-emerald-500/20 text-emerald-200 border-emerald-500/45 ${ring}`;
  }
  if (status === 'marginal') {
    return `bg-amber-500/20 text-amber-200 border-amber-500/45 ${ring}`;
  }
  return `bg-red-500/20 text-red-200 border-red-500/45 ${ring}`;
}

export const OsintHeatmap: React.FC<OsintHeatmapProps> = ({
  snapshot,
  onSelectSite,
  onJumpToBeach3D
}) => {
  const [regionFilter, setRegionFilter] = useState<'all' | 'north' | 'hengchun'>('all');
  const [opFilter, setOpFilter] = useState<'all' | 'amphibious' | 'airborne'>('all');
  const [selectedCell, setSelectedCell] = useState<{ siteId: string; slotIdx: number }>({
    siteId: snapshot.sites[0]?.id ?? 'haihu_beach',
    slotIdx: 0
  });

  const filteredSites = useMemo(() => {
    return snapshot.sites.filter((s) => {
      if (regionFilter !== 'all' && s.region !== regionFilter) return false;
      if (opFilter !== 'all' && s.op_type !== opFilter) return false;
      return true;
    });
  }, [snapshot.sites, regionFilter, opFilter]);

  const slotLabels = snapshot.synchronized_windows.all_slot_labels;
  const inspectedSite: OsintSite | undefined =
    snapshot.sites.find((s) => s.id === selectedCell.siteId) ?? snapshot.sites[0];
  const inspectedSlot: TimeSlot | undefined =
    inspectedSite?.slots[selectedCell.slotIdx] ?? inspectedSite?.slots[0];

  const northSyncCount = snapshot.synchronized_windows.north_sync_go.length;
  const southSyncCount = snapshot.synchronized_windows.hengchun_sync_go.length;

  return (
    <section
      id="osint-heatmap"
      className="scroll-mt-24 rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-4 space-y-3.5 print-surface print-break-avoid"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <CalendarClock className="w-4 h-4 text-sky-400" />
            <h2 className="text-sm sm:text-base font-bold text-white">
              48 小時多點同步開窗熱力圖（逐 3 小時 × 物理硬門檻檢核）
            </h2>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-teal-500/15 text-teal-200 border border-teal-400/30">
              即時公開模型（全臺統一口徑）
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            北＋恆春 8 點位（含補齊的八里海岸）先過<strong className="text-slate-200">硬門檻否決（⊘）</strong>再計分。點選色格檢視卡關因子；北部連動點位可一鍵切入桃竹 3D 戰情室。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 no-print">
          <div className="inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5 text-xs">
            {(
              [
                ['all', '全區 (8)'],
                ['north', '北部 (5)'],
                ['hengchun', '恆春 (3)']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRegionFilter(key)}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                  regionFilter === key ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5 text-xs">
            {(
              [
                ['all', '全任務'],
                ['amphibious', '兩棲'],
                ['airborne', '空降/機降']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setOpFilter(key)}
                className={`px-2.5 py-1 rounded-md font-semibold transition cursor-pointer ${
                  opFilter === key ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Synchronized Multi-Site Opening Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
        <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 px-3 py-2 flex items-center justify-between gap-2 print-subsurface">
          <div className="text-slate-300">
            <span className="font-bold text-white">北部同步開窗（≥ 2 點位同時有利）：</span>
            {northSyncCount > 0
              ? `未來 48h 共 ${northSyncCount} 時段（首段 ${snapshot.synchronized_windows.north_sync_go[0].label}：${snapshot.synchronized_windows.north_sync_go[0].sites.join('、')}）`
              : '未來 48h 無多點同步開窗時段'}
          </div>
          <span
            className={`px-2 py-0.5 rounded font-mono-num font-bold shrink-0 ${
              northSyncCount > 0 ? 'bg-amber-500/20 text-amber-200' : 'bg-emerald-500/20 text-emerald-200'
            }`}
          >
            {northSyncCount} 時段
          </span>
        </div>

        <div className="rounded-lg bg-[#0d182d] border border-slate-700/70 px-3 py-2 flex items-center justify-between gap-2 print-subsurface">
          <div className="text-slate-300">
            <span className="font-bold text-white">恆春同步開窗（≥ 2 點位同時有利）：</span>
            {southSyncCount > 0
              ? `未來 48h 共 ${southSyncCount} 時段（首段 ${snapshot.synchronized_windows.hengchun_sync_go[0].label}）`
              : '未來 48h 無多點同步開窗（落山風／浪高受限）'}
          </div>
          <span
            className={`px-2 py-0.5 rounded font-mono-num font-bold shrink-0 ${
              southSyncCount > 0 ? 'bg-amber-500/20 text-amber-200' : 'bg-emerald-500/20 text-emerald-200'
            }`}
          >
            {southSyncCount} 時段
          </span>
        </div>
      </div>

      {/* Heatmap Table */}
      <div className="overflow-x-auto pb-1">
        <table className="w-full border-separate border-spacing-1 min-w-[820px]">
          <thead>
            <tr>
              <th className="w-40 text-left text-xs font-bold text-slate-300 px-2 py-1 sticky left-0 bg-[#0a1324] z-10">
                點位 / 任務類型
              </th>
              {slotLabels.map((lbl, idx) => {
                const [d, t] = lbl.split(' ');
                const isFirstOfDay = idx === 0 || slotLabels[idx - 1]?.split(' ')[0] !== d;
                return (
                  <th key={lbl} className="text-center px-0.5 py-1">
                    <div
                      className={`text-[10px] font-mono-num ${
                        isFirstOfDay ? 'text-sky-300 font-bold' : 'text-slate-600'
                      }`}
                    >
                      {isFirstOfDay ? d : '·'}
                    </div>
                    <div className="text-[10px] font-mono-num text-slate-400 font-medium">{t}</div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {filteredSites.map((site) => (
              <tr key={site.id}>
                <td className="px-2 py-1 sticky left-0 bg-[#0a1324] z-10 border-r border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCell({ siteId: site.id, slotIdx: 0 });
                      onSelectSite?.(site.id);
                    }}
                    className="text-left group cursor-pointer"
                  >
                    <div className="text-xs font-bold text-slate-100 group-hover:text-sky-300 transition flex items-center gap-1.5">
                      <span>{site.name}</span>
                      <span className="text-[10px] font-normal px-1.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                        {site.region === 'north' ? '北' : '恆'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">{site.op_label}</div>
                  </button>
                </td>

                {site.slots.map((slot, sIdx) => {
                  const isSel = selectedCell.siteId === site.id && selectedCell.slotIdx === sIdx;
                  return (
                    <td key={slot.time_iso} className="p-0">
                      <button
                        type="button"
                        onClick={() => setSelectedCell({ siteId: site.id, slotIdx: sIdx })}
                        title={`${site.name} ${slot.label}：${slot.status_label}（指數 ${slot.index}）`}
                        className={`w-full h-9 rounded border flex flex-col items-center justify-center transition cursor-pointer ${slotClasses(
                          slot.status,
                          isSel
                        )}`}
                      >
                        <span className="font-mono-num text-[11px] font-bold leading-none">
                          {slot.veto_triggered ? '⊘' : slot.index}
                        </span>
                        {slot.veto_triggered && (
                          <span className="text-[9px] leading-none mt-0.5 opacity-80">否決</span>
                        )}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Slot Inspector */}
      {inspectedSite && inspectedSlot && (
        <div className="rounded-xl bg-[#0d182d] border border-slate-700/80 p-3.5 space-y-3 print-subsurface">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-white">
                {inspectedSite.name}（{inspectedSite.op_label}）
              </span>
              <span className="font-mono-num text-xs px-2 py-0.5 rounded bg-slate-800 text-sky-200 border border-slate-700 font-semibold">
                {inspectedSlot.label} 起始 3h
              </span>
              <span
                className={`text-xs font-bold px-2.5 py-0.5 rounded-full inline-flex items-center gap-1 ${
                  inspectedSlot.status === 'go'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                    : inspectedSlot.status === 'marginal'
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                      : 'bg-red-500/20 text-red-200 border border-red-500/40'
                }`}
              >
                {inspectedSlot.status === 'go' ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : inspectedSlot.status === 'no_go' ? (
                  <ShieldOff className="w-3.5 h-3.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                {inspectedSlot.status_label}・指數 {inspectedSlot.index}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              {inspectedSite.linked_beach_id && onJumpToBeach3D && (
                <button
                  type="button"
                  onClick={() => onJumpToBeach3D(inspectedSite.linked_beach_id!)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition cursor-pointer"
                >
                  切入桃竹 3D 精算 10 型載具
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
              {onSelectSite && (
                <a
                  href="#osint-map"
                  onClick={() => onSelectSite(inspectedSite.id)}
                  className="text-xs font-semibold text-sky-300 hover:text-sky-200"
                >
                  於地圖檢視 →
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-xs">
            {inspectedSite.op_type === 'amphibious' && (
              <>
                <div className="bg-[#08101e] rounded-lg border border-slate-800 p-2">
                  <div className="text-slate-400 flex items-center gap-1">
                    <Waves className="w-3.5 h-3.5 text-sky-400" /> 浪高 / 湧浪
                  </div>
                  <div className="font-mono-num font-bold text-white mt-0.5">
                    {inspectedSlot.metrics.wave_height_m?.toFixed(2) ?? '—'} m
                    <span className="text-[10px] font-normal text-slate-400 ml-1">
                      (湧 {inspectedSlot.metrics.swell_height_m?.toFixed(2) ?? '—'}m)
                    </span>
                  </div>
                </div>
                <div className="bg-[#08101e] rounded-lg border border-slate-800 p-2">
                  <div className="text-slate-400">相對潮位（MSL）</div>
                  <div className="font-mono-num font-bold text-white mt-0.5">
                    {inspectedSlot.metrics.tide_rel !== null
                      ? `${Math.round(inspectedSlot.metrics.tide_rel * 100)}%`
                      : '—'}
                    <span className="text-[10px] font-normal text-slate-400 ml-1">
                      ({inspectedSlot.metrics.tide_msl_m?.toFixed(2) ?? '—'}m)
                    </span>
                  </div>
                </div>
              </>
            )}

            <div className="bg-[#08101e] rounded-lg border border-slate-800 p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <Wind className="w-3.5 h-3.5 text-sky-400" /> 風速 / 陣風
              </div>
              <div className="font-mono-num font-bold text-white mt-0.5">
                {inspectedSlot.metrics.wind_ms} / {inspectedSlot.metrics.gust_ms} m/s
              </div>
            </div>

            <div className="bg-[#08101e] rounded-lg border border-slate-800 p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <Eye className="w-3.5 h-3.5 text-indigo-400" /> 最低能見度
              </div>
              <div className="font-mono-num font-bold text-white mt-0.5">
                {inspectedSlot.metrics.visibility_m >= 10000
                  ? '≥ 10 km'
                  : `${(inspectedSlot.metrics.visibility_m / 1000).toFixed(1)} km`}
              </div>
            </div>

            <div className="bg-[#08101e] rounded-lg border border-slate-800 p-2">
              <div className="text-slate-400 flex items-center gap-1">
                <CloudRain className="w-3.5 h-3.5 text-slate-400" /> 降雨 / 天氣
              </div>
              <div className="font-mono-num font-bold text-white mt-0.5">
                {inspectedSlot.metrics.precip_mm} mm
                <span className="text-[10px] font-normal text-slate-400 ml-1">
                  {inspectedSlot.metrics.weather_label}
                </span>
              </div>
            </div>

            <div className="bg-[#08101e] rounded-lg border border-slate-800 p-2">
              <div className="text-slate-400">低雲覆蓋 / 氣溫</div>
              <div className="font-mono-num font-bold text-white mt-0.5">
                {inspectedSlot.metrics.low_cloud_pct}% / {inspectedSlot.metrics.temp_c}°C
              </div>
            </div>
          </div>

          {inspectedSlot.veto_reasons.length > 0 || inspectedSlot.marginal_reasons.length > 0 ? (
            <div className="flex flex-wrap gap-2 text-xs">
              {inspectedSlot.veto_reasons.map((r) => (
                <span
                  key={r}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-500/20 text-red-200 border border-red-500/40 font-medium"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  硬門檻否決：{r}
                </span>
              ))}
              {inspectedSlot.marginal_reasons.map((r) => (
                <span
                  key={r}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/20 text-amber-200 border border-amber-500/40 font-medium"
                >
                  <AlertCircle className="w-3.5 h-3.5" />
                  條件受限：{r}
                </span>
              ))}
            </div>
          ) : (
            <div className="text-xs text-emerald-300 font-medium">
              ✓ 該時段未觸發物理硬門檻或警戒限制（仍須搭配縱軸軍事徵候獨立判讀）。
            </div>
          )}
        </div>
      )}
    </section>
  );
};
