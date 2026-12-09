import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Compass, Layers, Mountain, RotateCcw } from 'lucide-react';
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

const DEFAULT_VIEW = {
  center: [121.095, 25.015] as [number, number],
  zoom: 11.15,
  pitch: 56,
  bearing: -32
};

export const Coastline3DMap = React.forwardRef<Coastline3DMapHandle, Coastline3DMapProps>(
  ({ geojson, beaches, selectedBeachId, onSelectBeach }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const popupRef = useRef<maplibregl.Popup | null>(null);
    const [terrainEnabled, setTerrainEnabled] = useState(true);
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
          zoom: 12.8,
          pitch: 60,
          bearing: -35,
          duration: 900
        });
      },
      resetView: () => {
        const map = mapRef.current;
        if (!map) return;
        map.flyTo({
          ...DEFAULT_VIEW,
          duration: 900
        });
      }
    }));

    useEffect(() => {
      if (!containerRef.current || mapRef.current) return;

      const map = new maplibregl.Map({
        container: containerRef.current,
        center: DEFAULT_VIEW.center,
        zoom: DEFAULT_VIEW.zoom,
        pitch: DEFAULT_VIEW.pitch,
        bearing: DEFAULT_VIEW.bearing,
        maxPitch: 75,
        canvasContextAttributes: {
          preserveDrawingBuffer: true
        },
        style: {
          version: 8,
          glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
          sources: {
            // 深色衛星底圖（Esri World Imagery）
            satellite: {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
              ],
              tileSize: 256,
              attribution: 'Tiles © Esri & AWS Terrain'
            },
            // AWS 免費全球 DEM 3D 地形磚
            terrainDem: {
              type: 'raster-dem',
              tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
              encoding: 'terrarium',
              tileSize: 256,
              maxzoom: 14
            },
            hillshadeDem: {
              type: 'raster-dem',
              tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
              encoding: 'terrarium',
              tileSize: 256,
              maxzoom: 14
            }
          },
          layers: [
            {
              id: 'bg-ocean',
              type: 'background',
              paint: { 'background-color': '#06101f' }
            },
            {
              id: 'satellite-base',
              type: 'raster',
              source: 'satellite',
              paint: {
                'raster-brightness-max': 0.72,
                'raster-contrast': 0.18,
                'raster-saturation': -0.25
              }
            },
            {
              id: 'terrain-hillshade',
              type: 'hillshade',
              source: 'hillshadeDem',
              paint: {
                'hillshade-shadow-color': '#020617',
                'hillshade-highlight-color': '#38bdf8',
                'hillshade-exaggeration': 0.45
              }
            }
          ],
          terrain: {
            source: 'terrainDem',
            exaggeration: 2.2
          }
        }
      });

      map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

      map.on('load', () => {
        // 海岸區段 GeoJSON 線段圖層
        map.addSource('coastline-segments', {
          type: 'geojson',
          data: geojson
        });

        // 區段中心點（用於標示點位與文字）
        const pointFeatures: GeoJSON.FeatureCollection = {
          type: 'FeatureCollection',
          features: beaches.map((b) => ({
            type: 'Feature',
            properties: {
              id: b.beach_id,
              order: b.order,
              short_name: `${b.order}. ${b.short_name}`,
              overall_status: b.overall_status,
              wave_height_m: b.wave_height_m,
              avg_wind_speed_ms: b.avg_wind_speed_ms,
              best_landing_window: b.best_landing_window,
              tactical_summary: b.tactical_summary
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

        // 外層光暈線段
        map.addLayer({
          id: 'coastline-glow',
          type: 'line',
          source: 'coastline-segments',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': statusColorExpr,
            'line-width': 14,
            'line-opacity': 0.28,
            'line-blur': 6
          }
        });

        // 核心高對比藍/黃/紅線段
        map.addLayer({
          id: 'coastline-core',
          type: 'line',
          source: 'coastline-segments',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': statusColorExpr,
            'line-width': 5.5,
            'line-opacity': 0.96
          }
        });

        // 中心節點圓點
        map.addLayer({
          id: 'coastline-nodes',
          type: 'circle',
          source: 'coastline-centers',
          paint: {
            'circle-radius': 6,
            'circle-color': statusColorExpr,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#060b14'
          }
        });

        // 區段名稱標註
        map.addLayer({
          id: 'coastline-labels',
          type: 'symbol',
          source: 'coastline-centers',
          layout: {
            'text-field': ['get', 'short_name'],
            'text-size': 12,
            'text-offset': [0, -1.4],
            'text-anchor': 'bottom',
            'text-allow-overlap': true
          },
          paint: {
            'text-color': '#f8fafc',
            'text-halo-color': '#020617',
            'text-halo-width': 2
          }
        });

        // 互動游標與點擊事件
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
                  : '不適合登陸';

            popupRef.current?.remove();
            popupRef.current = new maplibregl.Popup({ offset: 14, closeButton: true })
              .setLngLat([b.center.lng, b.center.lat])
              .setHTML(
                `<div style="min-width:210px;font-family:'Noto Sans TC',sans-serif">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
                    <strong style="font-size:13px;color:#f8fafc">${b.order}. ${b.beach_name}</strong>
                    <span style="font-size:11px;font-weight:700;padding:2px 6px;border-radius:4px;background:${badgeColor}22;color:${badgeColor};border:1px solid ${badgeColor}66">${badgeText}</span>
                  </div>
                  <div style="font-size:11px;color:#cbd5e1;line-height:1.5">
                    <div>風速：${b.avg_wind_speed_ms} m/s (${b.wind_dir_label})｜浪高：${b.wave_height_m} m</div>
                    <div>最佳時段：<strong style="color:#7dd3fc">${b.best_landing_window}</strong></div>
                    <div style="margin-top:4px;color:#94a3b8">${b.tactical_summary}</div>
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

    // 切換 3D 地形起伏
    const toggleTerrain = () => {
      const map = mapRef.current;
      if (!map) return;
      if (terrainEnabled) {
        map.setTerrain(null);
        setTerrainEnabled(false);
      } else {
        map.setTerrain({ source: 'terrainDem', exaggeration: 2.2 });
        setTerrainEnabled(true);
      }
    };

    const handleReset = () => {
      mapRef.current?.flyTo({ ...DEFAULT_VIEW, duration: 900 });
    };

    return (
      <section className="relative rounded-xl overflow-hidden border border-sky-500/25 bg-[#07101f] shadow-[0_12px_40px_rgba(0,0,0,0.55)]">
        {/* 地圖主畫布容器 */}
        <div
          ref={containerRef}
          data-map-canvas-container="true"
          className="relative w-full h-[380px] sm:h-[440px] lg:h-[470px]"
        />

        {/* 左上角：3D 戰情圖例懸浮卡（會一併出現在匯出圖片中） */}
        <div className="absolute top-3 left-3 z-10 pointer-events-none max-w-[300px]">
          <div className="rounded-lg bg-[#060d1a]/88 backdrop-blur-md border border-sky-500/30 px-3.5 py-2.5 shadow-xl">
            <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-sky-300 uppercase">
              <Compass className="w-3.5 h-3.5" />
              3D 立體海岸登陸適宜度圖層
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                <span className="w-4 h-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
                適合登陸
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                <span className="w-4 h-1.5 rounded-full bg-yellow-400 shadow-[0_0_8px_#facc15]" />
                勉強可以
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                <span className="w-4 h-1.5 rounded-full bg-red-400 shadow-[0_0_8px_#f87171]" />
                不適合
              </span>
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400 leading-snug">
              北起竹圍漁港 (25.118°N) → 南至新豐紅毛港 (24.910°N)
            </p>
          </div>
        </div>

        {/* 左下角：快速按鈕（匯出時隱藏） */}
        <div
          className="absolute bottom-3 left-3 z-10 flex items-center gap-2"
          data-export-ignore="true"
        >
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#081224]/90 hover:bg-slate-800 text-slate-200 border border-slate-600/70 backdrop-blur-md transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
            重置 3D 視角
          </button>
          <button
            type="button"
            onClick={toggleTerrain}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#081224]/90 hover:bg-slate-800 text-slate-200 border border-slate-600/70 backdrop-blur-md transition cursor-pointer"
          >
            {terrainEnabled ? (
              <>
                <Mountain className="w-3.5 h-3.5 text-emerald-400" />
                3D 地形：開
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5 text-slate-400" />
                3D 地形：關
              </>
            )}
          </button>
          {selectedBeachId && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-md text-[11px] bg-sky-500/20 border border-sky-400/40 text-sky-200 backdrop-blur-md">
              已選取：{beaches.find((b) => b.beach_id === selectedBeachId)?.short_name}
            </span>
          )}
        </div>

        {/* 載入中提示 */}
        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#060b14]/75 text-xs text-sky-300 z-20 pointer-events-none">
            正在載入 3D 海岸地形圖層...
          </div>
        )}
      </section>
    );
  }
);

Coastline3DMap.displayName = 'Coastline3DMap';
