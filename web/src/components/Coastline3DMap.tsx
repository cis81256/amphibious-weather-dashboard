import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { Compass, MousePointerClick, RotateCcw } from 'lucide-react';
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
  compact?: boolean;
  showClickHint?: boolean;
  onSelectBeach: (beachId: string) => void;
}

// 軍用紅藍威脅配色：適宜登陸 = 紅色（高威脅）、勉可登陸 = 黃色、不宜登陸 = 藍色（防衛有利）
const STATUS_HEX = {
  blue: '#ef4444',
  yellow: '#facc15',
  red: '#3b82f6'
} as const;

const LABEL_OFFSETS: Record<string, [number, number]> = {
  'xiangshan-yangang': [-0.8, -0.4],
  'nanliao-zhubei': [-0.9, -0.5],
  'xinfeng-hongmaogang': [-0.9, -0.4],
  'kejian-fuxing': [-0.9, -0.4],
  'yongan-golden-coast': [-0.9, -0.5],
  'datan-algal-reef': [-1.0, -0.3],
  'guanyin-beach': [-0.9, -0.7],
  'caota-dunes': [-0.8, -0.6],
  xucuogang: [-0.8, -0.6],
  'zhuwei-shalun': [-0.7, -0.7],
  'haihu-linkou': [0.0, -0.9],
  'bali-taipei-port': [0.0, -0.9],
  'tamsui-sanzhi': [-0.6, -0.8],
  'shimen-baishawan': [0.0, -0.9],
  'jinshan-wanli': [0.6, -0.7],
  'keelung-ruifang': [0.7, -0.6],
  'gongliao-fulong': [0.9, -0.3],
  'toucheng-waiao': [0.9, 0.0],
  'zhuangwei-lanyang': [0.9, 0.0],
  'wujie-lize': [0.9, 0.1],
  'suao-dongao': [0.9, 0.2]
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
  if (containerWidth < 460) {
    return { top: 72, right: 20, bottom: 54, left: 68 };
  }
  if (containerWidth < 760) {
    return { top: 78, right: 30, bottom: 56, left: 92 };
  }
  if (containerWidth < 1050) {
    return { top: 80, right: 42, bottom: 60, left: 112 };
  }
  return { top: 72, right: 64, bottom: 64, left: 132 };
}

function buildEnrichedLineGeojson(
  baseGeojson: GeoJSON.FeatureCollection,
  beaches: BeachAssessment[]
): GeoJSON.FeatureCollection {
  const statusMap = new Map(beaches.map((b) => [b.beach_id, b.overall_status]));
  return {
    ...baseGeojson,
    features: baseGeojson.features.map((f) => ({
      ...f,
      properties: {
        ...(f.properties || {}),
        overall_status: statusMap.get(String(f.properties?.id)) || f.properties?.overall_status || 'yellow'
      }
    }))
  };
}

function buildCenterPointsGeojson(
  beaches: BeachAssessment[],
  selectedBeachId: string | null
): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: beaches.map((b) => ({
      type: 'Feature',
      properties: {
        id: b.beach_id,
        order: b.order,
        short_name: `${b.order}. ${b.short_name}`,
        overall_status: b.overall_status,
        is_selected: b.beach_id === selectedBeachId ? 1 : 0,
        label_offset: LABEL_OFFSETS[b.beach_id] || [-1.1, -0.6]
      },
      geometry: {
        type: 'Point',
        coordinates: [b.center.lng, b.center.lat]
      }
    }))
  };
}

export const Coastline3DMap = React.forwardRef<Coastline3DMapHandle, Coastline3DMapProps>(
  ({ geojson, beaches, selectedBeachId, compact = false, showClickHint = false, onSelectBeach }, ref) => {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<maplibregl.Map | null>(null);
    const boundsRef = useRef<maplibregl.LngLatBounds | null>(null);
    const onSelectRef = useRef(onSelectBeach);
    onSelectRef.current = onSelectBeach;

    const [mapReady, setMapReady] = useState(false);

    const fitFullCoastline = (duration = 650) => {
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
          zoom: compact ? 12.1 : 12.6,
          pitch: 0,
          bearing: 0,
          duration: 650
        });
      },
      resetView: () => {
        fitFullCoastline(650);
      }
    }));

    // 1. 初始化地圖（只建一次，不因切換日期/濾鏡/推演而重建閃爍）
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

      map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');

      map.on('load', () => {
        map.addSource('coastline-segments', {
          type: 'geojson',
          data: buildEnrichedLineGeojson(geojson, beaches)
        });

        map.addSource('coastline-centers', {
          type: 'geojson',
          data: buildCenterPointsGeojson(beaches, selectedBeachId)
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

        // 雙層渲染 - 底層半透明光暈
        map.addLayer({
          id: 'coastline-glow',
          type: 'line',
          source: 'coastline-segments',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': statusColorExpr,
            'line-width': ['interpolate', ['linear'], ['zoom'], 9.5, 11, 13, 18],
            'line-opacity': 0.28,
            'line-blur': 4.5
          }
        });

        // 細暗色底框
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

        // 雙層渲染 - 上層清晰實線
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

        // 選取中海灘外圈高亮環
        map.addLayer({
          id: 'coastline-selected-ring',
          type: 'circle',
          source: 'coastline-centers',
          filter: ['==', ['get', 'is_selected'], 1],
          paint: {
            'circle-radius': 14,
            'circle-color': '#38bdf8',
            'circle-opacity': 0.25,
            'circle-stroke-width': 2,
            'circle-stroke-color': '#38bdf8'
          }
        });

        // 區段中心圓點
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

        // 防重疊自動避讓標籤（21 段全覽不重疊、縮放分區自動展開）
        map.addLayer({
          id: 'coastline-labels',
          type: 'symbol',
          source: 'coastline-centers',
          layout: {
            'text-field': ['get', 'short_name'],
            'text-size': ['interpolate', ['linear'], ['zoom'], 8.5, 11.5, 10.5, 13.5, 12.5, 16],
            'text-variable-anchor': ['top', 'bottom', 'left', 'right', 'top-left', 'top-right'],
            'text-radial-offset': 0.85,
            'text-justify': 'auto',
            'text-allow-overlap': false,
            'text-ignore-placement': false,
            'text-padding': 4
          },
          paint: {
            'text-color': '#f8fafc',
            'text-halo-color': 'rgba(2, 6, 23, 0.96)',
            'text-halo-width': 2.8,
            'text-halo-blur': 0.5
          }
        });

        fitFullCoastline(0);

        const interactiveLayers = ['coastline-core', 'coastline-glow', 'coastline-nodes', 'coastline-labels'];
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
            onSelectRef.current(String(feature.properties.id));
          });
        }

        setMapReady(true);
      });

      mapRef.current = map;

      // 監聽容器寬高變化（滿版地圖 <-> 左側 1/3 分割轉換時自動平滑 resize）
      const ro = new ResizeObserver(() => {
        map.resize();
      });
      ro.observe(containerRef.current);

      return () => {
        ro.disconnect();
        map.remove();
        mapRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // 2. 即時更新地圖海岸線顏色、分區篩選視角與選取高亮
    useEffect(() => {
      const map = mapRef.current;
      if (!map || !mapReady) return;
      const visibleIds = new Set(beaches.map((b) => b.beach_id));
      const filteredGeojson: GeoJSON.FeatureCollection = {
        ...geojson,
        features: geojson.features.filter((f) => visibleIds.has(String(f.properties?.id)))
      };
      const segSrc = map.getSource('coastline-segments') as maplibregl.GeoJSONSource | undefined;
      const ptSrc = map.getSource('coastline-centers') as maplibregl.GeoJSONSource | undefined;
      if (segSrc) segSrc.setData(buildEnrichedLineGeojson(filteredGeojson, beaches));
      if (ptSrc) ptSrc.setData(buildCenterPointsGeojson(beaches, selectedBeachId));
      boundsRef.current = computeCoastlineBounds(filteredGeojson, beaches);
      if (!selectedBeachId && beaches.length > 0) {
        fitFullCoastline(450);
      }
    }, [geojson, beaches, selectedBeachId, mapReady]);

    // 3. 當切換滿版 <-> 左側 1/3 時，於 CSS 過渡結束後微調視角
    useEffect(() => {
      if (!mapReady) return;
      const timer = window.setTimeout(() => {
        mapRef.current?.resize();
        if (!selectedBeachId) {
          fitFullCoastline(500);
        } else {
          const target = beaches.find((b) => b.beach_id === selectedBeachId);
          if (target) {
            mapRef.current?.flyTo({
              center: [target.center.lng, target.center.lat],
              zoom: compact ? 11.8 : 12.4,
              duration: 500
            });
          }
        }
      }, 320);
      return () => window.clearTimeout(timer);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [compact, selectedBeachId, mapReady]);

    return (
      <section className="relative rounded-xl overflow-hidden border border-sky-500/30 bg-[#07101f] shadow-[0_12px_40px_rgba(0,0,0,0.55)] h-full">
        <div
          ref={containerRef}
          data-map-canvas-container="true"
          className={`relative w-full transition-all duration-300 ${
            compact
              ? 'h-[240px] sm:h-[300px] lg:h-[calc(100dvh-190px)] lg:min-h-[430px] lg:max-h-[760px]'
              : 'h-[310px] sm:h-[420px] lg:h-[calc(100dvh-190px)] lg:min-h-[430px] lg:max-h-[760px]'
          }`}
        />

        {/* 左上角：2D 圖例（紅適宜／黃勉可／藍不宜） */}
        <div className="absolute top-2.5 left-2.5 sm:top-3 sm:left-3 z-10 pointer-events-none max-w-[calc(100%-20px)]">
          <div className="rounded-xl bg-[#060d1a]/92 backdrop-blur-md border border-slate-700/80 px-2.5 py-1.5 sm:px-3.5 sm:py-2 shadow-xl">
            <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-sky-300">
              <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              2D 海岸適宜度
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm font-semibold">
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 h-2 rounded-full bg-red-500 shadow-[0_0_6px_#ef4444]" />
                適宜
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 h-2 rounded-full bg-yellow-400 shadow-[0_0_6px_#facc15]" />
                勉可
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-100">
                <span className="w-3.5 h-2 rounded-full bg-blue-500 shadow-[0_0_6px_#3b82f6]" />
                不宜
              </span>
            </div>
          </div>
        </div>

        {/* 滿版地圖引導提示（較寬螢幕顯示於右上角，避免窄手機遮擋圖例） */}
        {showClickHint && mapReady && (
          <div
            className="hidden md:block absolute top-3 right-3 z-10 pointer-events-none"
            data-export-ignore="true"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-sky-500/20 border border-sky-400/50 text-sky-100 text-sm sm:text-base font-semibold backdrop-blur-md shadow-lg animate-pulse">
              <MousePointerClick className="w-4 h-4 text-sky-300 shrink-0" />
              點選任一海岸點位，展開右側逐字情報簡報
            </div>
          </div>
        )}

        {/* 左下角：全區視角按鈕 */}
        <div
          className="absolute bottom-2.5 left-2.5 sm:bottom-3 sm:left-3 z-10 flex items-center gap-2"
          data-export-ignore="true"
        >
          <button
            type="button"
            onClick={() => fitFullCoastline(650)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm sm:text-base font-semibold bg-[#081224]/92 hover:bg-slate-800 text-slate-100 border border-slate-500/80 backdrop-blur-md transition cursor-pointer shadow-lg"
          >
            <RotateCcw className="w-4 h-4 text-sky-400" />
            全區視角
          </button>
        </div>

        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#060b14]/80 text-sm font-medium text-sky-300 z-20 pointer-events-none">
            正在載入海岸平面地圖...
          </div>
        )}
      </section>
    );
  }
);

Coastline3DMap.displayName = 'Coastline3DMap';
