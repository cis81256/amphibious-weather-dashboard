import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { MapPin, Plane, Waves, ShieldOff, Radio, ArrowUpRight } from 'lucide-react';
import type { OsintSite, OsintSnapshot } from './types';

interface OsintStrategicMapProps {
  snapshot: OsintSnapshot;
  selectedSiteId: string;
  onSelectSite: (siteId: string) => void;
  onJumpToBeach3D?: (beachId: string) => void;
}

const VIEW_PRESETS = {
  taiwan: { center: [120.95, 23.55] as [number, number], zoom: 6.1, label: '全臺總覽' },
  north: { center: [121.24, 25.095] as [number, number], zoom: 9.8, label: '北部重點區' },
  hengchun: { center: [120.74, 22.01] as [number, number], zoom: 10.6, label: '恆春半島區' }
};

const LABEL_OFFSETS: Record<string, { dx: number; dy: number }> = {
  haihu_beach: { dx: 12, dy: -22 },
  bali_coast: { dx: -74, dy: -22 },
  guanyin_coast: { dx: 14, dy: 6 },
  linkou_plateau: { dx: 14, dy: 4 },
  taoyuan_airport: { dx: -26, dy: 16 },
  haikou_beach: { dx: 14, dy: -10 },
  nanwan_beach: { dx: 14, dy: -6 },
  houbihu_port: { dx: -92, dy: 8 }
};

// 軍用紅藍配色：適宜登陸（開窗）= 紅色、勉可 = 黃色、不宜（硬門檻否決）= 藍色
function statusHex(status: OsintSite['current']['status']): string {
  if (status === 'go') return '#ef4444';
  if (status === 'marginal') return '#facc15';
  return '#3b82f6';
}

export const OsintStrategicMap: React.FC<OsintStrategicMapProps> = ({
  snapshot,
  selectedSiteId,
  onSelectSite,
  onJumpToBeach3D
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [activePreset, setActivePreset] = useState<'taiwan' | 'north' | 'hengchun'>('north');
  const [mapZoom, setMapZoom] = useState<number>(VIEW_PRESETS.north.zoom);

  const selectedSite = snapshot.sites.find((s) => s.id === selectedSiteId) ?? snapshot.sites[0];

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      center: VIEW_PRESETS.north.center,
      zoom: VIEW_PRESETS.north.zoom,
      pitch: 0,
      bearing: 0,
      dragRotate: false,
      style: {
        version: 8,
        sources: {
          satellite: {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            attribution: 'Tiles © Esri'
          }
        },
        layers: [
          {
            id: 'bg-ocean',
            type: 'background',
            paint: { 'background-color': '#071324' }
          },
          {
            id: 'satellite-base',
            type: 'raster',
            source: 'satellite',
            paint: {
              'raster-brightness-max': 0.82,
              'raster-contrast': 0.14,
              'raster-saturation': -0.15
            }
          }
        ]
      }
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    map.on('zoomend', () => setMapZoom(map.getZoom()));
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const showLabels = mapZoom >= 9.0;

    snapshot.sites.forEach((site) => {
      const color = statusHex(site.current.status);
      const isSel = site.id === selectedSiteId;
      const dotSize = showLabels ? (isSel ? 26 : 22) : isSel ? 18 : 14;
      const half = Math.round(dotSize / 2);
      const offset = LABEL_OFFSETS[site.id] ?? { dx: 14, dy: -6 };

      const el = document.createElement('div');
      el.style.position = 'relative';
      el.style.width = `${dotSize}px`;
      el.style.height = `${dotSize}px`;
      el.style.cursor = 'pointer';
      el.style.zIndex = isSel ? '20' : '10';
      el.title = `${site.name}：${site.current.status_label}（指數 ${site.current.index}）`;

      el.innerHTML = `
        <div style="
          width:${dotSize}px;height:${dotSize}px;border-radius:9999px;
          background:${color};
          border:2.5px solid ${isSel ? '#38bdf8' : '#f8fafc'};
          box-shadow:0 0 ${isSel ? 14 : 6}px ${isSel ? 'rgba(56,189,248,0.8)' : 'rgba(0,0,0,0.65)'};
          display:flex;align-items:center;justify-content:center;
          color:#ffffff;font-size:${showLabels ? 10 : 8}px;font-weight:700;
          font-family:'JetBrains Mono',monospace;
        ">
          ${showLabels ? (site.current.veto_triggered ? '⊘' : site.current.index) : ''}
        </div>
        ${
          showLabels
            ? `<span style="
                position:absolute;left:${half + offset.dx}px;top:${half + offset.dy}px;
                background:${isSel ? '#0284c7' : 'rgba(8,16,30,0.92)'};
                color:#ffffff;
                border:1px solid ${isSel ? '#7dd3fc' : 'rgba(148,163,184,0.5)'};
                padding:1px 6px;border-radius:4px;font-size:11px;font-weight:700;
                white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.55);
              ">${site.name}</span>`
            : ''
        }
      `;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        onSelectSite(site.id);
      });

      const marker = new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat([site.lon, site.lat])
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [snapshot.sites, selectedSiteId, onSelectSite, mapZoom]);

  const flyToPreset = (key: 'taiwan' | 'north' | 'hengchun') => {
    setActivePreset(key);
    mapRef.current?.flyTo({
      center: VIEW_PRESETS[key].center,
      zoom: VIEW_PRESETS[key].zoom,
      duration: 550
    });
  };

  // 48h curve vs Hard Gate line
  const isAmphib = selectedSite.op_type === 'amphibious';
  const metricSeries = selectedSite.slots.map((s) =>
    isAmphib ? (s.metrics.wave_height_m ?? 0) : s.metrics.gust_ms
  );
  const gateThreshold = isAmphib
    ? selectedSite.gates.wave_no_go_m
    : selectedSite.gates.gust_no_go_ms;
  const maxVal = Math.max(gateThreshold * 1.35, ...metricSeries, 1);

  const svgW = 460;
  const svgH = 122;
  const padL = 42;
  const padR = 16;
  const padT = 16;
  const padB = 22;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const points = metricSeries
    .map((v, i) => {
      const x = padL + (i / Math.max(1, metricSeries.length - 1)) * plotW;
      const y = padT + plotH - (v / maxVal) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const gateY = padT + plotH - (gateThreshold / maxVal) * plotH;

  return (
    <section
      id="osint-map"
      className="app-widget scroll-mt-24 rounded-xl bg-[#0a1324]/90 border border-slate-700/80 p-3.5 sm:p-4 space-y-3.5 print-surface print-break-avoid"
    >
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-sky-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-white truncate">
              全區戰略衛星地圖與測站詳情
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            點選任一點位檢視 48 小時作業安全上限曲線、滿／乾潮極值與即時官方航空氣象（METAR / TAF）。
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-700 bg-[#0d1729] p-0.5 text-xs no-print self-start">
          {(Object.keys(VIEW_PRESETS) as Array<keyof typeof VIEW_PRESETS>).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => flyToPreset(key)}
              className={`px-3 py-1 rounded-md font-semibold transition cursor-pointer ${
                activePreset === key ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              {VIEW_PRESETS[key].label}
            </button>
          ))}
        </div>
      </div>

      {/* Site selector pills (horizontally scrollable on mobile) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible no-print">
        {snapshot.sites.map((site) => {
          const active = site.id === selectedSite.id;
          const dotColor =
            site.current.status === 'go'
              ? 'bg-red-500'
              : site.current.status === 'marginal'
                ? 'bg-yellow-400'
                : 'bg-blue-500';
          return (
            <button
              key={site.id}
              type="button"
              onClick={() => {
                onSelectSite(site.id);
                setActivePreset(site.region);
                mapRef.current?.flyTo({ center: [site.lon, site.lat], zoom: 10.6, duration: 500 });
              }}
              className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:py-1 rounded-full text-xs font-semibold border transition cursor-pointer ${
                active
                  ? 'bg-sky-500 text-slate-950 border-sky-400'
                  : 'bg-[#0d1729] text-slate-200 border-slate-700 hover:border-sky-500/60'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${dotColor}`} />
              {site.name}
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-xl overflow-hidden border border-slate-700/90 min-h-[290px] sm:min-h-[380px] lg:min-h-[420px] relative">
          <div ref={containerRef} className="w-full h-[300px] sm:h-[380px] lg:h-[440px]" />
        </div>

        <div className="lg:col-span-6 bg-[#0d182d] rounded-xl border border-slate-700/80 p-3.5 sm:p-4 flex flex-col justify-between gap-3.5 print-subsurface">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-white">{selectedSite.name}</h3>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-sky-200 border border-slate-700 font-medium">
                    {selectedSite.region_label}・{selectedSite.op_label}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">{selectedSite.terrain_note}</p>
              </div>
              <span
                className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-bold ${
                  selectedSite.current.status === 'go'
                    ? 'bg-red-500/20 text-red-200 border border-red-400/50'
                    : selectedSite.current.status === 'marginal'
                      ? 'bg-yellow-500/20 text-yellow-200 border border-yellow-400/50'
                      : 'bg-blue-500/20 text-blue-200 border border-blue-400/50'
                }`}
              >
                當前：{selectedSite.current.status === 'go' ? '適宜開窗' : selectedSite.current.status === 'marginal' ? '勉可受限' : '超限不宜'}
              </span>
            </div>

            {selectedSite.linked_beach_id && onJumpToBeach3D && (
              <button
                type="button"
                onClick={() => onJumpToBeach3D(selectedSite.linked_beach_id!)}
                className="w-full no-print inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/50 text-sky-200 text-xs font-bold transition cursor-pointer"
              >
                進入「北臺 21 段兩棲精算」檢視 {selectedSite.linked_beach_label}
                <ArrowUpRight className="w-4 h-4" />
              </button>
            )}

            {selectedSite.current.veto_reasons.length > 0 && (
              <div className="rounded-lg bg-blue-950/60 border border-blue-500/45 px-3 py-2 text-xs text-blue-200 flex items-start gap-2">
                <ShieldOff className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div className="min-w-0 break-words">
                  <span className="font-bold">當前達作業安全上限（超限不宜）：</span>
                  {selectedSite.current.veto_reasons.join('；')}
                </div>
              </div>
            )}

            {/* 48h Threshold Curve */}
            <div className="bg-[#08101e] rounded-lg border border-slate-800 p-3 w-full max-w-full overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-1 text-xs mb-1">
                <span className="font-bold text-slate-200 flex items-center gap-1.5">
                  {isAmphib ? (
                    <Waves className="w-3.5 h-3.5 text-sky-400" />
                  ) : (
                    <Plane className="w-3.5 h-3.5 text-indigo-400" />
                  )}
                  未來 48 小時 {isAmphib ? '浪高（m）' : '最大陣風（m/s）'} vs. 安全上限
                </span>
                <span className="font-mono-num text-[11px] text-blue-300 font-semibold">
                  安全上限：{gateThreshold} {isAmphib ? 'm' : 'm/s'}
                </span>
              </div>
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-28 overflow-visible">
                <line
                  x1={padL}
                  y1={padT + plotH}
                  x2={svgW - padR}
                  y2={padT + plotH}
                  stroke="#334155"
                  strokeWidth="1"
                />
                <line
                  x1={padL}
                  y1={gateY}
                  x2={svgW - padR}
                  y2={gateY}
                  stroke="#60a5fa"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
                <text
                  x={padL - 10}
                  y={gateY + 3}
                  textAnchor="end"
                  fontSize="9.5"
                  fontWeight="700"
                  fill="#60a5fa"
                  fontFamily="JetBrains Mono"
                >
                  {gateThreshold}
                </text>
                <text
                  x={padL - 10}
                  y={padT + plotH}
                  textAnchor="end"
                  fontSize="9.5"
                  fill="#94a3b8"
                  fontFamily="JetBrains Mono"
                >
                  0
                </text>
                <polyline fill="none" stroke="#facc15" strokeWidth="2.2" points={points} />
                {metricSeries.map((v, i) => {
                  const x = padL + (i / Math.max(1, metricSeries.length - 1)) * plotW;
                  const y = padT + plotH - (v / maxVal) * plotH;
                  const exceeded = v >= gateThreshold;
                  return (
                    <g key={selectedSite.slots[i].time_iso}>
                      <circle cx={x} cy={y} r={exceeded ? 3.5 : 2.5} fill={exceeded ? '#3b82f6' : '#ef4444'} />
                      {i % 4 === 0 && (
                        <text
                          x={x}
                          y={svgH - 4}
                          textAnchor="middle"
                          fontSize="9"
                          fill="#94a3b8"
                          fontFamily="JetBrains Mono"
                        >
                          {selectedSite.slots[i].label.split(' ')[1]}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>

            {selectedSite.tide_extremes.length > 0 && (
              <div className="bg-[#08101e] rounded-lg border border-slate-800 p-3">
                <div className="text-xs font-bold text-slate-200 mb-1.5">
                  未來 48 小時滿／乾潮極值（Open-Meteo Marine MSL）
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                  {selectedSite.tide_extremes.slice(0, 4).map((ext) => (
                    <div key={ext.time} className="rounded bg-[#0d1729] border border-slate-800 px-2 py-1.5">
                      <span className={`font-bold ${ext.type === '滿潮' ? 'text-sky-400' : 'text-amber-300'}`}>
                        {ext.type}
                      </span>
                      <div className="font-mono-num text-slate-100 font-semibold">
                        {ext.time.slice(5, 16).replace('T', ' ')}
                      </div>
                      <div className="font-mono-num text-slate-400">{ext.height_m.toFixed(2)} m</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedSite.aviation && (
              <div className="bg-[#08101e] rounded-lg border border-slate-800 p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-200 flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5 text-emerald-400" />
                    即時官方航空氣象（{selectedSite.aviation.icao} METAR / TAF）
                  </span>
                  {selectedSite.aviation.metar?.flt_cat && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 font-mono-num font-bold text-[10px]">
                      {selectedSite.aviation.metar.flt_cat}
                    </span>
                  )}
                </div>
                {selectedSite.aviation.metar?.raw && (
                  <div className="font-mono-num text-[11px] bg-black/60 text-emerald-300 border border-slate-800 rounded p-2 break-all whitespace-pre-wrap">
                    {selectedSite.aviation.metar.raw}
                  </div>
                )}
                {selectedSite.aviation.taf?.raw && (
                  <div className="font-mono-num text-[10px] bg-slate-900/90 text-slate-300 border border-slate-800 rounded p-2 break-all whitespace-pre-wrap leading-relaxed">
                    {selectedSite.aviation.taf.raw}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="text-[11px] text-slate-400 pt-2 border-t border-slate-800 flex flex-wrap justify-between gap-2">
            <span>
              24h 最佳窗口：{selectedSite.best_24h_slot.label}（{selectedSite.best_24h_slot.status_label}）
            </span>
            <span>來源：{selectedSite.provenance.weather_source}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
