import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Compass, RotateCcw } from 'lucide-react';
import type { BeachAssessment } from '../types';

export interface Coastline3DMapHandle {
  captureCanvas: () => string | null;
  flyToBeach: (beach: BeachAssessment) => void;
  resetView: () => void;
}

interface Coastline3DMapProps {
  geojson: GeoJSON.FeatureCollection;
  beaches: BeachAssessment[];
  selectedBeachId: string | null;
  onSelectBeach: (beachId: string) => void;
}

// 狀態色彩語意分離：適合 = 翠綠色 (#10b981)，勉強 = 琥珀黃 (#facc15)，不適合 = 警戒紅 (#f87171)
const STATUS_HEX = {
  blue: '#10b981',
  yellow: '#facc15',
  red: '#f87171'
} as const;

// 依各段相鄰距離微調西北側（海側）標籤偏移量，避免「4. 觀音海岸」與「5. 大潭藻礁」重疊
const LABEL_OFFSETS: Record<string, [number, number]> = {
  'zhuwei-shalun': [-1.0, -0.8],
  xucuogang: [-1.1, -0.7],
  'caota-dunes': [-1.1, -0.7],
  'guanyin-beach': [-1.2, -1.1],
  'datan-algal-reef': [-1.5, -0.2],
  'yongan-golden-coast': [-1.2, -0.6],
  'kejian-fuxing': [-1.2, -0.5],
  'xinfeng-hongmaogang': [-1.1, -0.2]
};

function computeCoastlineBounds(
  geojson: GeoJSON.FeatureCollection,
  beaches: BeachAssessment[]
): maplibregl.LngLatBounds {
  const bounds = new maplibregl.LngLatBounds();
  for (const feature of geojson.features) {
    if (feature.geometry.type === 'LineString') {
      for (const coord of feature.geometry.coordinates) {
        bounds.extend([coord[0], coord[1]]);
      }
    }
  }
  for (const b of beaches) {
    bounds.extend([b.center.lng, b.center.lat]);
  }
  return bounds;
}

function getResponsiveFitPadding(containerWidth: number): maplibregl.PaddingOptions {
  if (containerWidth < 540) {
    // 窄螢幕手機：左上避開精巧圖例、下方避開全區視角與縮放鈕、左側預留海側文字空間
    return { top: 76, right: 26, bottom: 56, left: 78 };
  }
  if (containerWidth < 960) {
    // 半版桌面／平板
    return { top: 82, right: 42, bottom: 60, left: 108 };
  }
  // 寬螢幕桌面
  return { top: 72, right: 64, bottom: 64, left: 130 };
}

export const Coastline3DMap = React.forwardRef<Coastline3DMapHandle, Coastline3DMapProps>(
  ({ geojson, beaches, selectedBeachId, onSelectBeach }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const popupRef = useRef<maplibregl.Popup | null>(null);
    const boundsRef = useRef<maplibregl.LngLatBounds | null>(null);
    const [mapReady, setMapReady] = useState(false);

    const fitFullCoastline = (duration = 700) => {
      const map = mapRef.current;
      const bounds = boundsRef.current;
      if (!map || !bounds || bounds.isEmpty()) return;
      const width = containerRef.current?.clientWidth ?? 1024;
      map.fitBounds(bounds, {
        padding: getResponsiveFitPadding(width),
        maxZoom: 12.2,
        duration
      });
    };

    useImperativeHandle(ref, () => ({
      captureCanvas: () => {
        const map = mapRef.current;
        if (!map) return null;
        try {
          map.triggerRepaint();
          return map.getCanvas().toDataURL('image/png');
        } catch {
          return null;
        }
      },
      flyToBeach: (beach: BeachAssessment) => {
        const map = mapRef.current;
        if (!map) return;
        map.flyTo({
          center: [beach.center.lng, beach.center.lat],
          zoom: 12.8,
          pitch: 0,
          bearing: 0,
          duration: 700
        });
      },
      resetView: () => {
        fitFullCoastline(700);
      }
    }));

    useEffect(() => {
      if (!containerRef.current || mapRef.current) return;

      const bounds = computeCoastlineBounds(geojson, beaches);
      boundsRef.current = bounds;
      const initialWidth = containerRef.current.clientWidth || 1024;

      const map = new maplibregl.Map({
        container: containerRef.current,
        bounds,
        fitBoundsOptions: {
          padding: getResponsiveFitPadding(initialWidth),
          maxZoom: 12.2
        },
        pitch: 0,
        bearing: 0,
        maxPitch: 0,
        dragRotate: false,
        pitchWithRotate: false,
        canvasContextAttributes: {
          preserveDrawingBuffer: true
        },
        style: {
          version: 8,
          glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
          sources: {
            satellite: {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
              ],
              tileSize: 256,
              attribution: 'Tiles © Esri・Coastline © MOI'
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
                'raster-brightness-max': 0.84,
                'raster-contrast': 0.12,
                'raster-saturation': -0.12
              }
            }
          ]
        }
      });

      // 縮放控制項移至右下角，與左下角「全區視角」對齊，徹底避免遮擋竹圍漁港與草漯沙丘
      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

      map.on('load', () => {
        map.addSource('coastline-segments', {
          type: 'geojson',
          data: geojson
        });

        const pointFeatures: GeoJSON.FeatureCollection = {
          type: 'FeatureCollection',
          features: beaches.map((b) => ({
            type: 'Feature',
            properties: {
              id: b.beach_id,
              order: b.order,
              short_name: `${b.order}. ${b.short_name}`,
              overall_status: b.overall_status,
              label_offset: LABEL_OFFSETS[b.beach_id] || [-1.1, -0.6]
            },
            geometry: {
              type: 'Point',
              coordinates: [b.center.lng, b.center.lat]
            }
          }))
        };

        map.addSource('coastline-centers', {
          type: 'geojson',
          data: pointFeatures
        });

        const statusColorExpr: maplibregl.ExpressionSpecification = [
          'match',
          ['get', 'overall_status'],
          'blue',
          STATUS_HEX.blue,
          'yellow',
          STATUS_HEX.yellow,
          'red',
          STATUS_HEX.red,
          '#94a3b8'
        ];

        // 雙層渲染 - 底層：寬版半透明警戒光暈，保留底圖沙灘與防風林地形辨識度
        map.addLayer({
          id: 'coastline-glow',
          type: 'line',
          source: 'coastline-segments',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': statusColorExpr,
            'line-width': ['interpolate', ['linear'], ['zoom'], 9.5, 11, 13, 18],
            'line-opacity': 0.26,
            'line-blur': 4.5
          }
        });

        // 細暗色底框：確保高亮水際線在淺色沙灘上依然銳利清晰
        map.addLayer({
          id: 'coastline-casing',
          type: 'line',
          source: 'coastline-segments',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#020617',
            'line-width': ['interpolate', ['linear'], ['zoom'], 9.5, 4.8, 13, 6.8],
            'line-opacity': 0.58
          }
        });

        // 雙層渲染 - 上層：較細、清晰的實線貼齊真實海岸水際線輪廓
        map.addLayer({
          id: 'coastline-core',
          type: 'line',
          source: 'coastline-segments',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': statusColorExpr,
            'line-width': ['interpolate', ['linear'], ['zoom'], 9.5, 2.8, 13, 4.2],
            'line-opacity': 0.98
          }
        });

        // 區段中心圓點標記
        map.addLayer({
          id: 'coastline-nodes',
          type: 'circle',
          source: 'coastline-centers',
          paint: {
            'circle-radius': ['interpolate', ['linear'], ['zoom'], 9.5, 5.5, 13, 7.5],
            'circle-color': statusColorExpr,
            'circle-stroke-width': 2.2,
            'circle-stroke-color': '#040914'
          }
        });

        // 西北側（海側）統一排列之高對比標籤，含厚深色外發光與防重疊偏移
        map.addLayer({
          id: 'coastline-labels',
          type: 'symbol',
          source: 'coastline-centers',
          layout: {
            'text-field': ['get', 'short_name'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 9.5, 12.5, 12.5, 14.5],
            'text-anchor': 'bottom-right',
            'text-justify': 'right',
            'text-offset': ['get', 'label_offset'],
            'text-allow-overlap': true,
            'text-ignore-placement': false,
            'text-padding': 4
          },
          paint: {
            'text-color': '#f8fafc',
            'text-halo-color': 'rgba(2, 6, 23, 0.96)',
            'text-halo-width': 3.2,
            'text-halo-blur': 0.6
          }
        });

        // 確保載入後完整貼合全區海岸線
        fitFullCoastline(0);

        const interactiveLayers = ['coastline-core', 'coastline-glow', 'coastline-nodes'];
        for (const layerId of interactiveLayers) {
          map.on('mouseenter', layerId, () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', layerId, () => {
            map.getCanvas().style.cursor = '';
          });
          map.on('click', layerId, (e) => {
            const feature = e.features?.[0];
            if (!feature?.properties?.id) return;
            const id = String(feature.properties.id);
            onSelectBeach(id);

            const b = beaches.find((item) => item.beach_id === id);
            if (!b) return;
            const badgeColor = STATUS_HEX[b.overall_status];
            const badgeText =
              b.overall_status === 'blue'
                ? '適合登陸'
                : b.overall_status === 'yellow'
                  ? '勉強可以'
                  : '不適合';

            popupRef.current?.remove();
            popupRef.current = new maplibregl.Popup({ offset: 14, closeButton: true })
              .setLngLat([b.center.lng, b.center.lat])
              .setHTML(
                `<div style="min-width:215px;font-family:'Noto Sans TC',sans-serif">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
                    <strong style="font-size:15px;color:#ffffff">${b.order}. ${b.short_name}</strong>
                    <span style="font-size:12px;font-weight:700;padding:2px 8px;border-radius:6px;background:${badgeColor}26;color:${badgeColor};border:1px solid ${badgeColor}88">${badgeText}</span>
                  </div>
                  <div style="font-size:13px;color:#e2e8f0;line-height:1.55">
                    <div>風速：<strong>${b.avg_wind_speed_ms} m/s</strong> (${b.wind_dir_label})</div>
                    <div>浪高：<strong>${b.wave_height_m} m</strong>｜${b.weather_label}</div>
                    <div>最佳時段：<strong style="color:#7dd3fc">${b.best_landing_window}</strong></div>
                  </div>
                </div>`
              )
              .addTo(map);
          });
        }

        setMapReady(true);
      });

      mapRef.current = map;

      return () => {
        popupRef.current?.remove();
        map.remove();
        mapRef.current = null;
      };
    }, [geojson, beaches, onSelectBeach]);

    const handleReset = () => {
      fitFullCoastline(700);
    };

    return (
      <section className="relative rounded-xl overflow-hidden border border-sky-500/30 bg-[#07101f] shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
        {/* 2D 平面地圖畫布 */}
        <div
          ref={containerRef}
          data-map-canvas-container="true"
          className="relative w-full h-[270px] sm:h-[380px] lg:h-[445px]"
        />

        {/* 左上角：2D 圖例（翠綠 / 黃 / 紅） */}
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 pointer-events-none">
          <div className="rounded-lg sm:rounded-xl bg-[#060d1a]/90 backdrop-blur-md border border-slate-700/80 px-2.5 py-2 sm:px-3.5 sm:py-2.5 shadow-xl">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-sky-300">
              <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              2D 海岸適宜度
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 sm:gap-x-3.5 gap-y-1 text-xs sm:text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 sm:w-4 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
                適合
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 sm:w-4 h-1.5 rounded-full bg-yellow-400 shadow-[0_0_6px_#facc15]" />
                勉強
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 sm:w-4 h-1.5 rounded-full bg-red-400 shadow-[0_0_6px_#f87171]" />
                不宜
              </span>
            </div>
          </div>
        </div>

        {/* 左下角：全區視角按鈕與選取狀態（與右下角縮放控制項水平對齊） */}
        <div
          className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-10 flex items-center gap-2"
          data-export-ignore="true"
        >
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#081224]/92 hover:bg-slate-800 text-slate-100 border border-slate-500/80 backdrop-blur-md transition cursor-pointer shadow-lg"
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400" />
            全區視角
          </button>
          {selectedBeachId && (
            <span className="hidden sm:inline-flex items-center px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium bg-sky-500/20 border border-sky-400/50 text-sky-100 backdrop-blur-md">
              已選取：{beaches.find((b) => b.beach_id === selectedBeachId)?.short_name}
            </span>
          )}
        </div>

        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#060b14]/80 text-sm sm:text-base font-medium text-sky-300 z-20 pointer-events-none">
            正在載入海岸平面地圖...
          </div>
        )}
      </section>
    );
  }
);

Coastline3DMap.displayName = 'Coastline3DMap';
