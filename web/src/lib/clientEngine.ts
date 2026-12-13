import type {
  BeachAssessment,
  BeachMeta,
  CategoryAssessment,
  CrosswindImpact,
  StatusLevel,
  VehicleAssessment,
  VehicleFilter,
  VehicleSpec,
  WhatIfConfig
} from '../types';

const STATUS_SEVERITY: Record<StatusLevel, number> = { blue: 0, yellow: 1, red: 2 };
const SEVERITY_TO_STATUS: StatusLevel[] = ['blue', 'yellow', 'red'];

function worstStatus(...statuses: StatusLevel[]): StatusLevel {
  let maxSev = 0;
  for (const s of statuses) {
    const sev = STATUS_SEVERITY[s] ?? 0;
    if (sev > maxSev) maxSev = sev;
  }
  return SEVERITY_TO_STATUS[maxSev];
}

export function windDirToLabel(deg: number): string {
  const dirs = ['北', '北北東', '東北', '東北東', '東', '東南東', '東南', '南南東', '南', '南南西', '西南', '西南西', '西', '西北西', '西北', '北北西'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

export function waveToSeaState(waveM: number): string {
  if (waveM < 0.5) return '平靜 (0-2級)';
  if (waveM < 1.25) return '小浪 (3級)';
  if (waveM < 2.5) return '中浪 (4級)';
  if (waveM < 4.0) return '大浪 (5級)';
  return '巨浪 (6級+)';
}

export function calcCrosswind(windSpeedMs: number, windDirDeg: number, approachHeadingDeg: number): number {
  const diffRad = ((windDirDeg - approachHeadingDeg) * Math.PI) / 180;
  return Number((Math.abs(Math.sin(diffRad)) * windSpeedMs).toFixed(2));
}

function classifyCrosswind(cw: number): CrosswindImpact {
  if (cw <= 5.5) return 'none';
  if (cw <= 9.5) return 'moderate';
  return 'severe';
}

function parseSlopeDenominator(slopeRatio?: string): number | null {
  if (!slopeRatio) return null;
  const match = slopeRatio.match(/1\s*:\s*(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

function evaluateVehicleClient(
  vehicle: VehicleSpec,
  beach: BeachMeta,
  w: {
    avg_wind_speed_ms: number;
    wind_dir_deg: number;
    wave_height_m: number;
    visibility_km: number;
    rainfall_mm_hr: number;
    has_lightning: boolean;
    tide_height_m: number;
    tide_delta_m?: number;
  }
): VehicleAssessment {
  const reasons: string[] = [];
  const factors: StatusLevel[] = [];

  if (vehicle.blocked_substrates?.includes(beach.substrate)) {
    factors.push('red');
    reasons.push(`底質阻絕(${beach.substrate_label})`);
  } else if (vehicle.caution_substrates?.includes(beach.substrate)) {
    factors.push('yellow');
    reasons.push(`底質受限(${beach.substrate_label})`);
  } else {
    factors.push('blue');
  }

  const th = vehicle.thresholds;
  if (w.avg_wind_speed_ms > th.wind_speed_ms.yellow_max) {
    factors.push('red');
    reasons.push(`風速超標(${w.avg_wind_speed_ms}m/s)`);
  } else if (w.avg_wind_speed_ms > th.wind_speed_ms.blue_max) {
    factors.push('yellow');
    reasons.push(`風速偏強(${w.avg_wind_speed_ms}m/s)`);
  }

  if (w.wave_height_m > th.wave_height_m.yellow_max) {
    factors.push('red');
    reasons.push(`浪高超標(${w.wave_height_m}m)`);
  } else if (w.wave_height_m > th.wave_height_m.blue_max) {
    factors.push('yellow');
    reasons.push(`浪高警戒(${w.wave_height_m}m)`);
  }

  const cw = calcCrosswind(w.avg_wind_speed_ms, w.wind_dir_deg, beach.approach_heading_deg);
  if (cw > th.crosswind_ms.yellow_max) {
    factors.push('red');
    reasons.push(`強側風(${cw}m/s)`);
  } else if (cw > th.crosswind_ms.blue_max) {
    factors.push('yellow');
    reasons.push(`側風影響(${cw}m/s)`);
  }

  if (w.visibility_km < th.visibility_km.yellow_min) {
    factors.push('red');
    reasons.push(`低能見度(${w.visibility_km}km)`);
  } else if (w.visibility_km < th.visibility_km.blue_min) {
    factors.push('yellow');
    reasons.push(`能見度受限(${w.visibility_km}km)`);
  }

  if (w.rainfall_mm_hr > th.rainfall_mm_hr.yellow_max) {
    factors.push('red');
    reasons.push(`強降雨(${w.rainfall_mm_hr}mm/h)`);
  } else if (w.rainfall_mm_hr > th.rainfall_mm_hr.blue_max) {
    factors.push('yellow');
    reasons.push(`降雨影響(${w.rainfall_mm_hr}mm/h)`);
  }

  if (w.has_lightning) {
    factors.push(th.lightning_effect || 'yellow');
    reasons.push('雷擊警報');
  }

  if (vehicle.tide_sensitivity !== 'none' && Number(vehicle.min_beaching_depth_m) > 0) {
    const effDepth = Number((Number(beach.mean_nearshore_depth_m) + w.tide_height_m).toFixed(2));
    if (effDepth < Number(vehicle.min_beaching_depth_m)) {
      factors.push('red');
      reasons.push(`水深不足(有效${effDepth}m < 需${vehicle.min_beaching_depth_m}m)`);
    } else if (effDepth < Number(vehicle.min_beaching_depth_m) + 0.3) {
      factors.push('yellow');
      reasons.push(`水深緊繃(有效${effDepth}m)`);
    }
  }

  if (vehicle.tide_sensitivity === 'high' && typeof w.tide_delta_m === 'number' && w.tide_delta_m < -0.5) {
    factors.push('yellow');
    reasons.push(`急退潮坐灘風險(3h降${Math.abs(w.tide_delta_m).toFixed(1)}m)`);
  }

  const slopeDenom = parseSlopeDenominator(beach.slope_ratio);
  if (vehicle.category_id === 'lst' && slopeDenom && slopeDenom > 60) {
    factors.push('yellow');
    reasons.push(`緩坡提前觸底風險(${beach.slope_ratio})`);
  }

  if (vehicle.category_id === 'aav' && beach.substrate === 'mudflat' && w.tide_height_m < 0) {
    factors.push('yellow');
    reasons.push(`低潮泥灘裸露(潮位${w.tide_height_m}m，陷車風險高)`);
  }

  const defaultOk =
    vehicle.category_id === 'lpd_lhd'
      ? '外海泛水／起降可行（母艦不直接搶灘）'
      : '各項天候與水深條件符合標準';

  return {
    vehicle_id: vehicle.id,
    category_id: vehicle.category_id,
    name: vehicle.name,
    alias: vehicle.alias,
    icon: vehicle.icon,
    draft_m: Number(vehicle.draft_m),
    draft_display: vehicle.draft_display,
    min_beaching_depth_m: Number(vehicle.min_beaching_depth_m),
    status: worstStatus(...factors),
    reasons: reasons.length ? reasons : [defaultOk]
  };
}

function rollupOverall(cats: CategoryAssessment[], hasLightning: boolean): StatusLevel {
  const primary = cats.filter((c) => ['lcac', 'aav', 'lcu', 'lst'].includes(c.category_id));
  const blueCats = primary.filter((c) => c.status === 'blue').length;
  const yellowCats = primary.filter((c) => c.status === 'yellow').length;
  if (blueCats >= 3 && !hasLightning) return 'blue';
  if (blueCats >= 1 || yellowCats >= 2) return 'yellow';
  return 'red';
}

/**
 * 依據「載具濾鏡」、「24小時時間軸滑桿」與「What-If 假設推演」即時重算 8 段海岸狀態
 */
export function computeInteractiveBeaches(
  baseBeaches: BeachAssessment[],
  vehicleFilter: VehicleFilter,
  activeSlotIndex: number | null,
  whatIf: WhatIfConfig,
  vehiclesCatalog?: VehicleSpec[],
  beachesMeta?: BeachMeta[]
): BeachAssessment[] {
  const metaMap = new Map<string, BeachMeta>((beachesMeta || []).map((m) => [m.id, m]));

  return baseBeaches.map((b) => {
    const slot = activeSlotIndex !== null ? b.hourly_slots?.[activeSlotIndex] : null;
    const meta: BeachMeta = metaMap.get(b.beach_id) || {
      id: b.beach_id,
      approach_heading_deg: 140,
      mean_nearshore_depth_m: 1.4,
      substrate: b.substrate,
      substrate_label: b.substrate_label
    };

    const windSpeed = whatIf.enabled
      ? whatIf.windSpeedMs
      : slot
        ? slot.avg_wind_speed_ms
        : b.avg_wind_speed_ms;
    const waveHeight = whatIf.enabled
      ? whatIf.waveHeightM
      : slot
        ? slot.wave_height_m
        : b.wave_height_m;
    const windDir = whatIf.enabled ? whatIf.windDirDeg : b.wind_dir_deg;
    const hasLightning = whatIf.enabled ? whatIf.hasLightning : b.has_lightning;
    const tideM = slot
      ? slot.tide_height_m
      : Math.max(
          b.current_tide_m,
          ...(b.hourly_slots || []).map((s) => s.tide_height_m),
          ...(b.tide_schedule || []).map((t) => t.height_m)
        );

    const tideDeltaM =
      slot && activeSlotIndex !== null
        ? typeof slot.tide_delta_m === 'number'
          ? slot.tide_delta_m
          : activeSlotIndex + 1 < (b.hourly_slots?.length || 0)
            ? Number((b.hourly_slots[activeSlotIndex + 1].tide_height_m - slot.tide_height_m).toFixed(2))
            : activeSlotIndex > 0
              ? Number((slot.tide_height_m - b.hourly_slots[activeSlotIndex - 1].tide_height_m).toFixed(2))
              : 0
        : undefined;

    const needsReeval = (whatIf.enabled || slot !== null) && vehiclesCatalog && vehiclesCatalog.length > 0;

    let categoryAssessments = b.category_assessments;
    let overallStatus = b.overall_status;
    let cwMs = b.crosswind_ms;
    let cwImpact = b.crosswind_impact;

    if (needsReeval && vehiclesCatalog) {
      cwMs = calcCrosswind(windSpeed, windDir, meta.approach_heading_deg);
      cwImpact = classifyCrosswind(cwMs);
      const vRes = vehiclesCatalog.map((v) =>
        evaluateVehicleClient(v, meta, {
          avg_wind_speed_ms: windSpeed,
          wind_dir_deg: windDir,
          wave_height_m: waveHeight,
          visibility_km: b.visibility_km,
          rainfall_mm_hr: b.rainfall_mm_hr,
          has_lightning: hasLightning,
          tide_height_m: tideM,
          tide_delta_m: tideDeltaM
        })
      );
      const surface = vRes.filter((v) => v.category_id === 'lcac' || v.category_id === 'aav');
      const surfaceBlocked = surface.length > 0 && surface.every((v) => v.status === 'red');

      categoryAssessments = b.category_assessments.map((cat) => {
        const items = vRes
          .filter((v) => v.category_id === cat.category_id)
          .map((item) => {
            if (cat.category_id === 'lpd_lhd' && surfaceBlocked && item.status === 'blue') {
              return {
                ...item,
                status: 'yellow' as StatusLevel,
                reasons: ['平面突擊子載具（氣墊艇／兩棲裝甲）全數受阻，僅限外海垂直機降（母艦不直接搶灘）']
              };
            }
            return item;
          });
        const blue = items.filter((i) => i.status === 'blue').length;
        const yellow = items.filter((i) => i.status === 'yellow').length;
        const red = items.filter((i) => i.status === 'red').length;
        const status: StatusLevel =
          items.length > 0 && blue === items.length ? 'blue' : blue > 0 || yellow > 0 ? 'yellow' : 'red';
        return {
          ...cat,
          status,
          counts: { total: items.length, blue, yellow, red },
          vehicles: items
        };
      });
      overallStatus = rollupOverall(categoryAssessments, hasLightning);
    } else if (slot) {
      overallStatus = slot.overall_status;
    }

    // 套用「載具濾鏡」：若指定單一類別，則該段海岸線顏色直接反映該類別載具的登陸適宜度！
    const displayStatus: StatusLevel =
      vehicleFilter === 'all'
        ? overallStatus
        : categoryAssessments.find((c) => c.category_id === vehicleFilter)?.status ?? overallStatus;

    return {
      ...b,
      avg_wind_speed_ms: Number(windSpeed.toFixed(1)),
      wind_dir_deg: windDir,
      wind_dir_label: windDirToLabel(windDir),
      wave_height_m: Number(waveHeight.toFixed(2)),
      sea_state_label: waveToSeaState(waveHeight),
      has_lightning: hasLightning,
      crosswind_ms: cwMs,
      crosswind_impact: cwImpact,
      current_tide_m: slot ? slot.tide_height_m : b.current_tide_m,
      overall_status: displayStatus,
      category_assessments: categoryAssessments
    };
  });
}

/**
 * 產生可直接貼入 LINE / 簡報的格式化戰情文字簡報
 */
export function buildCopyableIntelBrief(
  dateLabel: string,
  beaches: BeachAssessment[],
  selectedBeach: BeachAssessment | null,
  vehicleFilter: VehicleFilter,
  whatIf: WhatIfConfig
): string {
  const statusZh = (s: StatusLevel) => (s === 'blue' ? '🟢適合' : s === 'yellow' ? '🟡勉強' : '🔴不宜');
  const blueN = beaches.filter((b) => b.overall_status === 'blue').length;
  const yellowN = beaches.filter((b) => b.overall_status === 'yellow').length;
  const redN = beaches.filter((b) => b.overall_status === 'red').length;

  const lines: string[] = [
    `【桃園—新竹海岸・天候對敵登陸影響研判】`,
    `日期：${dateLabel}${whatIf.enabled ? `（⚠️ What-If 推演：風速 ${whatIf.windSpeedMs}m/s、浪高 ${whatIf.waveHeightM}m）` : ''}`,
    `濾鏡：${vehicleFilter === 'all' ? '全載具綜合' : vehicleFilter.toUpperCase()}`,
    `全線態勢：🟢適合 ${blueN} 段｜🟡勉強 ${yellowN} 段｜🔴不宜 ${redN} 段`
  ];

  if (selectedBeach) {
    lines.push(
      ``,
      `▶ 重點區段：${String(selectedBeach.order).padStart(2, '0')} ${selectedBeach.beach_name}（${statusZh(selectedBeach.overall_status)}）`,
      `• 天氣／海象：${selectedBeach.weather_label}｜風速 ${selectedBeach.avg_wind_speed_ms}m/s (${selectedBeach.wind_dir_label}，側風 ${selectedBeach.crosswind_ms}m/s)｜浪高 ${selectedBeach.wave_height_m}m`,
      `• 潮汐時刻：${selectedBeach.tide_summary}（潮位 ${selectedBeach.tide_level_range_m}）`,
      `• 有利登陸時段：${selectedBeach.best_landing_window}`,
      `• 載具研判：${selectedBeach.category_assessments.map((c) => `${c.short_name}${statusZh(c.status)}`).join(' / ')}`,
      `• 綜評：${selectedBeach.tactical_summary}`
    );
  } else {
    lines.push(``, `▶ 各段簡覽：`);
    for (const b of beaches) {
      lines.push(
        `${String(b.order).padStart(2, '0')} ${b.short_name}：${statusZh(b.overall_status)}｜浪 ${b.wave_height_m}m｜風 ${b.avg_wind_speed_ms}m/s｜最佳 ${b.best_landing_window}`
      );
    }
  }

  return lines.join('\n');
}
