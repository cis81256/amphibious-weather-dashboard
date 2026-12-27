/**
 * 天氣對敵登陸影響 — 評估運算引擎
 * 依據 data/vehicles.json、data/beaches.json、data/rules.json 計算：
 * 1. 側風分量與影響分級
 * 2. 有效近岸水深與吃水線比對
 * 3. 各載具藍/黃/紅燈號與原因
 * 4. 依類別彙整燈號（供表格折疊與展開）
 * 5. 各海灘綜合燈號（供 3D 海岸線著色）與最佳登陸時間窗
 */

const STATUS_SEVERITY = { blue: 0, yellow: 1, red: 2 };
const SEVERITY_TO_STATUS = ['blue', 'yellow', 'red'];

export function worstStatus(...statuses) {
  let maxSev = 0;
  for (const s of statuses) {
    const sev = STATUS_SEVERITY[s] ?? 0;
    if (sev > maxSev) maxSev = sev;
  }
  return SEVERITY_TO_STATUS[maxSev];
}

export function calcCrosswind(windSpeedMs, windDirDeg, approachHeadingDeg) {
  const diffRad = ((windDirDeg - approachHeadingDeg) * Math.PI) / 180;
  return Number((Math.abs(Math.sin(diffRad)) * windSpeedMs).toFixed(2));
}

export function classifyCrosswindImpact(crosswindMs, rules) {
  const { none_max_ms, moderate_max_ms } = rules.formulas.crosswind_ms.general_beach_thresholds;
  if (crosswindMs <= none_max_ms) return 'none';
  if (crosswindMs <= moderate_max_ms) return 'moderate';
  return 'severe';
}

export function windDirToLabel(deg) {
  const dirs = ['北', '北北東', '東北', '東北東', '東', '東南東', '東南', '南南東', '南', '南南西', '西南', '西南西', '西', '西北西', '西北', '北北西'];
  const idx = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return dirs[idx];
}

export function waveToSeaStateLabel(waveM) {
  if (waveM < 0.5) return '平靜 (0-2級)';
  if (waveM < 1.25) return '小浪 (3級)';
  if (waveM < 2.5) return '中浪 (4級)';
  if (waveM < 4.0) return '大浪 (5級)';
  return '巨浪 (6級+)';
}

export function windToBeaufort(ms) {
  const limits = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  for (let i = 0; i < limits.length; i++) {
    if (ms < limits[i]) return i;
  }
  return 12;
}

export function parseSlopeDenominator(slopeRatio) {
  if (typeof slopeRatio !== 'string') return null;
  const match = slopeRatio.match(/1\s*:\s*(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
}

/**
 * 評估單一載具在特定海灘與特定天候條件下的登陸適宜度
 */
export function evaluateVehicle(vehicle, beach, weather, rules) {
  const reasons = [];
  const factorStatuses = [];

  // 1. 底質檢核
  if (vehicle.blocked_substrates?.includes(beach.substrate)) {
    factorStatuses.push('red');
    reasons.push(`底質阻絕(${beach.substrate_label})`);
  } else if (vehicle.caution_substrates?.includes(beach.substrate)) {
    factorStatuses.push('yellow');
    reasons.push(`底質受限(${beach.substrate_label})`);
  } else {
    factorStatuses.push('blue');
  }

  const th = vehicle.thresholds;

  // 2. 平均風速
  if (weather.avg_wind_speed_ms > th.wind_speed_ms.yellow_max) {
    factorStatuses.push('red');
    reasons.push(`風速超標(${weather.avg_wind_speed_ms}m/s)`);
  } else if (weather.avg_wind_speed_ms > th.wind_speed_ms.blue_max) {
    factorStatuses.push('yellow');
    reasons.push(`風速偏強(${weather.avg_wind_speed_ms}m/s)`);
  }

  // 3. 浪高
  if (weather.wave_height_m > th.wave_height_m.yellow_max) {
    factorStatuses.push('red');
    reasons.push(`浪高超標(${weather.wave_height_m}m)`);
  } else if (weather.wave_height_m > th.wave_height_m.blue_max) {
    factorStatuses.push('yellow');
    reasons.push(`浪高警戒(${weather.wave_height_m}m)`);
  }

  // 4. 側風分量
  const crosswindMs = calcCrosswind(weather.avg_wind_speed_ms, weather.wind_dir_deg, beach.approach_heading_deg);
  if (crosswindMs > th.crosswind_ms.yellow_max) {
    factorStatuses.push('red');
    reasons.push(`強側風(${crosswindMs}m/s)`);
  } else if (crosswindMs > th.crosswind_ms.blue_max) {
    factorStatuses.push('yellow');
    reasons.push(`側風影響(${crosswindMs}m/s)`);
  }

  // 5. 能見度
  if (weather.visibility_km < th.visibility_km.yellow_min) {
    factorStatuses.push('red');
    reasons.push(`低能見度(${weather.visibility_km}km)`);
  } else if (weather.visibility_km < th.visibility_km.blue_min) {
    factorStatuses.push('yellow');
    reasons.push(`能見度受限(${weather.visibility_km}km)`);
  }

  // 6. 降雨量
  if (weather.rainfall_mm_hr > th.rainfall_mm_hr.yellow_max) {
    factorStatuses.push('red');
    reasons.push(`強降雨(${weather.rainfall_mm_hr}mm/h)`);
  } else if (weather.rainfall_mm_hr > th.rainfall_mm_hr.blue_max) {
    factorStatuses.push('yellow');
    reasons.push(`降雨影響(${weather.rainfall_mm_hr}mm/h)`);
  }

  // 7. 雷擊
  if (weather.has_lightning) {
    factorStatuses.push(th.lightning_effect || 'yellow');
    reasons.push('雷擊警報');
  }

  // 8. 潮位水深 vs 吃水需求
  if (vehicle.tide_sensitivity !== 'none' && vehicle.min_beaching_depth_m > 0) {
    const effDepth = Number((beach.mean_nearshore_depth_m + weather.tide_height_m).toFixed(2));
    const { blue_buffer, yellow_buffer } = rules.formulas.effective_water_depth_m.margin_m;
    if (effDepth < vehicle.min_beaching_depth_m + yellow_buffer) {
      factorStatuses.push('red');
      reasons.push(`水深不足(有效${effDepth}m < 需${vehicle.min_beaching_depth_m}m)`);
    } else if (effDepth < vehicle.min_beaching_depth_m + blue_buffer) {
      factorStatuses.push('yellow');
      reasons.push(`水深緊繃(有效${effDepth}m)`);
    }
  }

  // 8b. 漲退潮相位檢核（高吃水搶灘艦艇遇急退潮有坐灘風險）
  const ebbThreshold = rules?.formulas?.tide_phase_check?.ebb_drop_threshold_m ?? -0.5;
  if (
    vehicle.tide_sensitivity === 'high' &&
    typeof weather.tide_delta_m === 'number' &&
    weather.tide_delta_m < ebbThreshold
  ) {
    factorStatuses.push('yellow');
    reasons.push(`急退潮坐灘風險(3h降${Math.abs(weather.tide_delta_m).toFixed(1)}m)`);
  }

  // 9. 海灘緩坡過早觸底檢核（大型坦克登陸艦 LST）
  const maxSlopeDenom = rules?.formulas?.beach_slope_check?.lst_gentle_slope_max_denom ?? 60;
  const slopeDenom = parseSlopeDenominator(beach.slope_ratio);
  if (vehicle.category_id === 'lst' && slopeDenom && slopeDenom > maxSlopeDenom) {
    factorStatuses.push('yellow');
    reasons.push(`緩坡提前觸底風險(${beach.slope_ratio})`);
  }

  // 10. 兩棲裝甲車（AAV）低潮泥灘裸露檢核
  const lowTideThreshold = rules?.formulas?.aav_low_tide_mudflat?.low_tide_threshold_m ?? 0.0;
  if (vehicle.category_id === 'aav' && beach.substrate === 'mudflat' && weather.tide_height_m < lowTideThreshold) {
    factorStatuses.push('yellow');
    reasons.push(`低潮泥灘裸露(潮位${weather.tide_height_m}m，陷車風險高)`);
  }

  const status = worstStatus(...factorStatuses);
  const defaultOkReason =
    vehicle.category_id === 'lpd_lhd'
      ? '外海泛水／起降可行（母艦不直接搶灘）'
      : '各項天候與水深條件符合標準';

  return {
    vehicle_id: vehicle.id,
    name: vehicle.name,
    alias: vehicle.alias,
    icon: vehicle.icon,
    draft_m: vehicle.draft_m,
    draft_display: vehicle.draft_display,
    min_beaching_depth_m: vehicle.min_beaching_depth_m,
    status,
    reasons: reasons.length > 0 ? reasons : [defaultOkReason]
  };
}

/**
 * 依類別彙整載具評估結果（含大型兩棲艦之平面突擊子載具連動規則）
 */
export function rollupCategories(categories, vehicleResults) {
  const surfaceBlocked =
    vehicleResults.filter((v) => v.category_id === 'lcac' || v.category_id === 'aav').length > 0 &&
    vehicleResults
      .filter((v) => v.category_id === 'lcac' || v.category_id === 'aav')
      .every((v) => v.status === 'red');

  return categories.map((cat) => {
    const items = vehicleResults
      .filter((v) => v.category_id === cat.id)
      .map((item) => {
        // 子載具連動規則：若氣墊艇與兩棲裝甲在該段全數受阻，外海母艦最高只判勉強（僅限垂直機降）
        if (cat.id === 'lpd_lhd' && surfaceBlocked && item.status === 'blue') {
          return {
            ...item,
            status: 'yellow',
            reasons: ['平面突擊子載具（氣墊艇／兩棲裝甲）全數受阻，僅限外海垂直機降（母艦不直接搶灘）']
          };
        }
        return item;
      });
    const blueCount = items.filter((i) => i.status === 'blue').length;
    const yellowCount = items.filter((i) => i.status === 'yellow').length;
    const redCount = items.filter((i) => i.status === 'red').length;

    let status = 'red';
    if (items.length > 0 && blueCount === items.length) {
      status = 'blue';
    } else if (blueCount > 0 || yellowCount > 0) {
      status = 'yellow';
    }

    return {
      category_id: cat.id,
      category_name: cat.name,
      short_name: cat.short_name,
      name_en: cat.name_en,
      icon: cat.icon,
      status,
      counts: {
        total: items.length,
        blue: blueCount,
        yellow: yellowCount,
        red: redCount
      },
      vehicles: items
    };
  });
}

/**
 * 決定海灘區段綜合燈號（供 3D 地形圖藍/黃/紅線段著色）
 */
export function determineBeachOverallStatus(categoryAssessments, hasLightning, rules) {
  const primaryIds = rules.beach_overall_rollup_rules.primary_assault_categories;
  const primary = categoryAssessments.filter((c) => primaryIds.includes(c.category_id));
  const blueCats = primary.filter((c) => c.status === 'blue').length;
  const yellowCats = primary.filter((c) => c.status === 'yellow').length;

  if (blueCats >= 3 && !hasLightning) return 'blue';
  if (blueCats >= 1 || yellowCats >= 2) return 'yellow';
  return 'red';
}

/**
 * 掃描當日 8 個 3 小時時段，找出最佳登陸時間窗
 */
export function computeBestLandingWindow(beach, hourlySlots, vehiclesData, rules) {
  const evaluatedSlots = hourlySlots.map((slot, idx) => {
    const tideDeltaM =
      idx + 1 < hourlySlots.length
        ? Number((hourlySlots[idx + 1].tide_height_m - slot.tide_height_m).toFixed(2))
        : idx > 0
          ? Number((slot.tide_height_m - hourlySlots[idx - 1].tide_height_m).toFixed(2))
          : 0;
    const slotWithPhase = { ...slot, tide_delta_m: tideDeltaM };
    const vResults = vehiclesData.vehicles.map((v) => ({
      ...evaluateVehicle(v, beach, slotWithPhase, rules),
      category_id: v.category_id
    }));
    const catRollups = rollupCategories(vehiclesData.categories, vResults);
    const overallStatus = determineBeachOverallStatus(catRollups, slot.has_lightning, rules);
    const blueCount = vResults.filter((v) => v.status === 'blue').length;
    const yellowCount = vResults.filter((v) => v.status === 'yellow').length;
    const crosswindMs = calcCrosswind(slot.avg_wind_speed_ms, slot.wind_dir_deg, beach.approach_heading_deg);

    // 綜合分數（越高代表對敵登陸越有利）
    const score =
      blueCount * 100 +
      yellowCount * 30 -
      slot.wave_height_m * 15 -
      crosswindMs * 3 +
      slot.tide_height_m * 8 -
      (slot.has_lightning ? 120 : 0);

    return {
      time_label: slot.time_label,
      start_hour: slot.start_hour,
      end_hour: slot.end_hour,
      tide_height_m: slot.tide_height_m,
      tide_delta_m: tideDeltaM,
      wave_height_m: slot.wave_height_m,
      avg_wind_speed_ms: slot.avg_wind_speed_ms,
      crosswind_ms: crosswindMs,
      overall_status: overallStatus,
      blue_vehicles: blueCount,
      yellow_vehicles: yellowCount,
      score: Number(score.toFixed(1))
    };
  });

  const viable = evaluatedSlots.filter((s) => s.overall_status !== 'red');
  if (viable.length === 0) {
    return {
      best_landing_window: rules.best_landing_window_rules.fallback_label,
      best_slot: null,
      evaluated_slots: evaluatedSlots
    };
  }

  // 選出分數最高的最佳時段，並嘗試合併相鄰可行時段（最多 6 小時）
  const sorted = [...viable].sort((a, b) => b.score - a.score);
  const top = sorted[0];
  const nextSlot = viable.find((s) => s.start_hour === top.end_hour && s.score >= top.score - 45);
  const prevSlot = viable.find((s) => s.end_hour === top.start_hour && s.score >= top.score - 45);

  let startH = top.start_hour;
  let endH = top.end_hour;
  if (nextSlot) {
    endH = nextSlot.end_hour;
  } else if (prevSlot) {
    startH = prevSlot.start_hour;
  }

  const fmt = (h) => `${String(h).padStart(2, '0')}:00`;
  const tag = top.overall_status === 'blue' ? '（有利）' : '（受限）';

  return {
    best_landing_window: `${fmt(startH)}–${fmt(endH)} ${tag}`,
    best_slot: top,
    evaluated_slots: evaluatedSlots
  };
}

/**
 * 產生簡潔專業的戰術綜合評估文字
 */
export function buildTacticalSummary(beach, overallStatus, weather, crosswindImpact, categoryAssessments) {
  const blueNames = categoryAssessments.filter((c) => c.status === 'blue').map((c) => c.short_name);
  const yellowNames = categoryAssessments.filter((c) => c.status === 'yellow').map((c) => c.short_name);

  const constraints = [];
  if (weather.has_lightning) constraints.push('雷擊威脅');
  if (weather.wave_height_m >= 2.0) constraints.push(`浪高${weather.wave_height_m}m`);
  else if (weather.wave_height_m >= 1.3) constraints.push(`中浪${weather.wave_height_m}m`);
  if (crosswindImpact === 'severe') constraints.push(`強側風${weather.crosswind_ms}m/s`);
  else if (crosswindImpact === 'moderate') constraints.push(`側風${weather.crosswind_ms}m/s`);
  if (beach.substrate === 'shallow_reef') constraints.push('藻礁底質阻絕');
  if (beach.substrate === 'mudflat') constraints.push('河口泥灘易陷車');

  const constraintText = constraints.length > 0 ? `主要限制：${constraints.join('、')}。` : '海氣象條件整體平穩。';

  if (overallStatus === 'blue') {
    return `適合登陸。${blueNames.join('、')}均可作業；${constraintText}`;
  }
  if (overallStatus === 'yellow') {
    const usable = [...blueNames, ...yellowNames].slice(0, 3).join('、');
    return `勉強可行（限${usable || '部分載具'}高潮時段）。${constraintText}`;
  }
  return `不適合登陸。${constraintText}`;
}

/**
 * 完整評估單一海灘當日狀態
 */
export function evaluateBeachDay(beach, dayWeather, vehiclesData, rules) {
  const crosswindMs = calcCrosswind(
    dayWeather.avg_wind_speed_ms,
    dayWeather.wind_dir_deg,
    beach.approach_heading_deg
  );
  const crosswindImpact = classifyCrosswindImpact(crosswindMs, rules);

  // 先找最佳登陸時段（以該日 8 個 3 小時時段計算）
  const { best_landing_window, best_slot, evaluated_slots } = computeBestLandingWindow(
    beach,
    dayWeather.hourly_slots,
    vehiclesData,
    rules
  );

  // 代表性評估條件：採用當日最高潮位（兩棲搶灘規劃基準）搭配當日代表氣象，並於表格另列 06:00 潮位與逐時窗
  const maxDailyTideM = Math.max(
    dayWeather.current_tide_m,
    ...(dayWeather.hourly_slots || []).map((s) => s.tide_height_m),
    ...(dayWeather.tide_schedule || []).map((t) => t.height_m)
  );
  const representativeTideM = Number(maxDailyTideM.toFixed(2));
  const repWeather = {
    ...dayWeather,
    crosswind_ms: crosswindMs,
    tide_height_m: representativeTideM
  };

  const vehicleResults = vehiclesData.vehicles.map((v) => ({
    ...evaluateVehicle(v, beach, repWeather, rules),
    category_id: v.category_id
  }));

  const categoryAssessments = rollupCategories(vehiclesData.categories, vehicleResults);
  const overallStatus = determineBeachOverallStatus(categoryAssessments, dayWeather.has_lightning, rules);
  const tacticalSummary = buildTacticalSummary(
    beach,
    overallStatus,
    repWeather,
    crosswindImpact,
    categoryAssessments
  );

  return {
    beach_id: beach.id,
    order: beach.order,
    zone: beach.zone,
    zone_label: beach.zone_label,
    beach_name: beach.name,
    short_name: beach.short_name,
    county: beach.county,
    township: beach.township,
    substrate: beach.substrate,
    substrate_label: beach.substrate_label,
    center: beach.center,
    weather_code: dayWeather.weather_code,
    weather_label: dayWeather.weather_label,
    visibility_km: dayWeather.visibility_km,
    rainfall_mm_hr: dayWeather.rainfall_mm_hr,
    has_lightning: dayWeather.has_lightning,
    avg_wind_speed_ms: dayWeather.avg_wind_speed_ms,
    gust_wind_speed_ms: dayWeather.gust_wind_speed_ms,
    beaufort_scale: windToBeaufort(dayWeather.avg_wind_speed_ms),
    wind_dir_deg: dayWeather.wind_dir_deg,
    wind_dir_label: windDirToLabel(dayWeather.wind_dir_deg),
    crosswind_ms: crosswindMs,
    crosswind_impact: crosswindImpact,
    wave_height_m: dayWeather.wave_height_m,
    sea_state_label: waveToSeaStateLabel(dayWeather.wave_height_m),
    tide_summary: dayWeather.tide_summary,
    tide_level_range_m: dayWeather.tide_level_range_m,
    current_tide_m: dayWeather.current_tide_m,
    tide_schedule: dayWeather.tide_schedule,
    overall_status: overallStatus,
    best_landing_window,
    tactical_summary: tacticalSummary,
    category_assessments: categoryAssessments,
    hourly_slots: evaluated_slots
  };
}
