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

// 清晰正北 2D 平面視角（完整涵蓋竹圍漁港至新豐紅毛港）
const DEFAULT_VIEW = {
  center: [121.105, 25.015] as [number, number],
  zoom: 10.6,
  pitch: 0,
  bearing: 0
};

export const Coastline3DMap = React.forwardRef<Coastline3DMapHandle, Coastline3DMapProps>(
  ({ geojson, beaches, selectedBeachId, onSelectBeach }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const popupRef = useRef<maplibregl.Popup | null>(null);
    const [mapReady, setMapReady] = useState(false);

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
          zoom: 12.6,
          pitch: 0,
          bearing: 0,
          duration: 700
        });
      },
      resetView: () => {
        const map = mapRef.current;
        if (!map) return;
        map.flyTo({
          ...DEFAULT_VIEW,
          duration: 700
        });
      }
    }));

    useEffect(() => {
      if (!containerRef.current || mapRef.current) return;

      const map = new maplibregl.Map({
        container: containerRef.current,
        center: DEFAULT_VIEW.center,
        zoom: DEFAULT_VIEW.zoom,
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
              attribution: 'Tiles © Esri'
            }
          },
          layers: [
            {
              id: 'bg-ocean',
              type: 'background',
              paint: { 'background-color': '#081426' }
            },
            {
              id: 'satellite-base',
              type: 'raster',
              source: 'satellite',
              paint: {
                'raster-brightness-max': 0.82,
                'raster-contrast': 0.12,
                'raster-saturation': -0.15
              }
            }
          ]
        }
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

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
              overall_status: b.overall_status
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
          '#38bdf8',
          'yellow',
          '#facc15',
          'red',
          '#f87171',
          '#94a3b8'
        ];

        // 外層柔光
        map.addLayer({
          id: 'coastline-glow',
          type: 'line',
          source: 'coastline-segments',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': statusColorExpr,
            'line-width': 18,
            'line-opacity': 0.3,
            'line-blur': 6
          }
        });

        // 粗體清晰 2D 海岸線段
        map.addLayer({
          id: 'coastline-core',
          type: 'line',
          source: 'coastline-segments',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': statusColorExpr,
            'line-width': 7.5,
            'line-opacity': 0.98
          }
        });

        // 大圓點節點
        map.addLayer({
          id: 'coastline-nodes',
          type: 'circle',
          source: 'coastline-centers',
          paint: {
            'circle-radius': 8,
            'circle-color': statusColorExpr,
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#060b14'
          }
        });

        // 放大高對比海灘名稱標註
        map.addLayer({
          id: 'coastline-labels',
          type: 'symbol',
          source: 'coastline-centers',
          layout: {
            'text-field': ['get', 'short_name'],
            'text-size': 14,
            'text-offset': [0, -1.5],
            'text-anchor': 'bottom',
            'text-allow-overlap': true
          },
          paint: {
            'text-color': '#ffffff',
            'text-halo-color': '#020617',
            'text-halo-width': 2.5
          }
        });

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
            const badgeColor =
              b.overall_status === 'blue'
                ? '#38bdf8'
                : b.overall_status === 'yellow'
                  ? '#facc15'
                  : '#f87171';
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
                `<div style="min-width:220px;font-family:'Noto Sans TC',sans-serif">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
                    <strong style="font-size:16px;color:#ffffff">${b.order}. ${b.short_name}</strong>
                    <span style="font-size:13px;font-weight:700;padding:2px 8px;border-radius:6px;background:${badgeColor}26;color:${badgeColor};border:1px solid ${badgeColor}88">${badgeText}</span>
                  </div>
                  <div style="font-size:14px;color:#e2e8f0;line-height:1.6">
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
      mapRef.current?.flyTo({ ...DEFAULT_VIEW, duration: 700 });
    };

    return (
      <section className="relative rounded-xl overflow-hidden border border-sky-500/30 bg-[#07101f] shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
        {/* 2D 平面地圖畫布 */}
        <div
          ref={containerRef}
          data-map-canvas-container="true"
          className="relative w-full h-[260px] sm:h-[380px] lg:h-[440px]"
        />

        {/* 左上角：清晰 2D 圖例（手機精巧、桌機大字） */}
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 pointer-events-none">
          <div className="rounded-lg sm:rounded-xl bg-[#060d1a]/90 backdrop-blur-md border border-sky-500/35 px-2.5 py-2 sm:px-4 sm:py-3 shadow-xl">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-sky-300">
              <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              2D 海岸適宜度
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 sm:gap-x-4 gap-y-1 text-xs sm:text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 sm:w-5 h-1.5 sm:h-2 rounded-full bg-sky-400" />
                適合
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 sm:w-5 h-1.5 sm:h-2 rounded-full bg-yellow-400" />
                勉強
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 sm:w-5 h-1.5 sm:h-2 rounded-full bg-red-400" />
                不宜
              </span>
            </div>
          </div>
        </div>

        {/* 左下角：重置視角按鈕（匯出時隱藏） */}
        <div
          className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-10 flex items-center gap-2"
          data-export-ignore="true"
        >
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-semibold bg-[#081224]/92 hover:bg-slate-800 text-slate-100 border border-slate-500/80 backdrop-blur-md transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400" />
            全區視角
          </button>
          {selectedBeachId && (
            <span className="hidden sm:inline-flex items-center px-3 py-2 rounded-lg text-sm font-medium bg-sky-500/25 border border-sky-400/50 text-sky-100 backdrop-blur-md">
              已選取：{beaches.find((b) => b.beach_id === selectedBeachId)?.short_name}
            </span>
          )}
        </div>

        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#060b14]/80 text-base font-medium text-sky-300 z-20 pointer-events-none">
            正在載入海岸平面地圖...
          </div>
        )}
      </section>
    );
  }
);

Coastline3DMap.displayName = 'Coastline3DMap';
