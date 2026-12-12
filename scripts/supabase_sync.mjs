/**
 * Supabase REST API 同步模組（零外部相依，使用 Node 原生 fetch）
 * 當環境變數 SUPABASE_URL 與 SUPABASE_SERVICE_ROLE_KEY 均存在時，
 * 自動同步基礎知識庫（categories / vehicles / beaches）與當日評估結果至 Supabase。
 */

async function supabaseUpsert(supabaseUrl, serviceKey, table, rows, onConflict) {
  const url = new URL(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/${table}`);
  if (onConflict) url.searchParams.set('on_conflict', onConflict);

  const headers = {
    apikey: serviceKey,
    'Content-Type': 'application/json',
    Prefer: 'resolution=merge-duplicates,return=representation'
  };
  // 相容舊版 JWT service_role key 與新版 sb_secret_ key
  if (serviceKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }

  const res = await fetch(url.toString(), {
    method: 'POST',
    headers,
    body: JSON.stringify(rows),
    signal: AbortSignal.timeout(20000)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Supabase upsert ${table} failed (${res.status}): ${errText}`);
  }
  return res.json();
}

export async function syncToSupabase({
  supabaseUrl,
  serviceKey,
  vehiclesData,
  beachesData,
  beachesGeojson,
  snapshot
}) {
  if (!supabaseUrl || !serviceKey) {
    return { synced: false, reason: '未設定 SUPABASE_URL 或 SUPABASE_SERVICE_ROLE_KEY，略過雲端資料庫同步。' };
  }

  // 1. 同步載具類別
  await supabaseUpsert(
    supabaseUrl,
    serviceKey,
    'vehicle_categories',
    vehiclesData.categories.map((c, idx) => ({
      id: c.id,
      name: c.name,
      name_en: c.name_en,
      short_name: c.short_name,
      icon: c.icon,
      description: c.description,
      sort_order: idx + 1
    })),
    'id'
  );

  // 2. 同步載具明細
  await supabaseUpsert(
    supabaseUrl,
    serviceKey,
    'vehicles',
    vehiclesData.vehicles.map((v) => ({
      id: v.id,
      category_id: v.category_id,
      name: v.name,
      alias: v.alias,
      icon: v.icon,
      draft_m: v.draft_m,
      draft_display: v.draft_display,
      min_beaching_depth_m: v.min_beaching_depth_m,
      max_speed_knots: v.max_speed_knots,
      capacity: v.capacity,
      tide_sensitivity: v.tide_sensitivity,
      allowed_substrates: v.allowed_substrates || [],
      caution_substrates: v.caution_substrates || [],
      blocked_substrates: v.blocked_substrates || [],
      thresholds: v.thresholds,
      notes: v.notes
    })),
    'id'
  );

  // 3. 同步海岸區段
  const geoMap = new Map(beachesGeojson.features.map((f) => [f.properties.id, f.geometry]));
  await supabaseUpsert(
    supabaseUrl,
    serviceKey,
    'beaches',
    beachesData.beaches.map((b) => ({
      id: b.id,
      sort_order: b.order,
      name: b.name,
      short_name: b.short_name,
      county: b.county,
      township: b.township,
      center_lat: b.center.lat,
      center_lng: b.center.lng,
      length_km: b.length_km,
      coastline_bearing_deg: b.coastline_bearing_deg,
      approach_heading_deg: b.approach_heading_deg,
      substrate: b.substrate,
      substrate_label: b.substrate_label,
      slope_ratio: b.slope_ratio,
      mean_nearshore_depth_m: b.mean_nearshore_depth_m,
      tidal_range_m: b.tidal_range_m,
      cwa_mapping: b.cwa_mapping,
      geometry_geojson: geoMap.get(b.id) || {},
      terrain_notes: b.terrain_notes
    })),
    'id'
  );

  // 4. 寫入每日評估主紀錄
  const [runRow] = await supabaseUpsert(
    supabaseUrl,
    serviceKey,
    'daily_runs',
    [
      {
        assessment_date: snapshot.assessment_date,
        generated_at: snapshot.generated_at,
        data_source: snapshot.data_source,
        status: snapshot.status,
        overall_summary: snapshot.overall_summary,
        raw_meta: {
          note: snapshot.note,
          counts: snapshot.summary_counts,
          forecast_days: snapshot.forecast_days || []
        }
      }
    ],
    'assessment_date'
  );

  // 5. 寫入當日各海灘評估結果
  await supabaseUpsert(
    supabaseUrl,
    serviceKey,
    'daily_beach_assessments',
    snapshot.beaches.map((b) => ({
      run_id: runRow.id,
      assessment_date: snapshot.assessment_date,
      beach_id: b.beach_id,
      weather_code: b.weather_code,
      weather_label: b.weather_label,
      visibility_km: b.visibility_km,
      rainfall_mm_hr: b.rainfall_mm_hr,
      has_lightning: b.has_lightning,
      avg_wind_speed_ms: b.avg_wind_speed_ms,
      gust_wind_speed_ms: b.gust_wind_speed_ms,
      wind_dir_deg: b.wind_dir_deg,
      wind_dir_label: b.wind_dir_label,
      crosswind_ms: b.crosswind_ms,
      crosswind_impact: b.crosswind_impact,
      wave_height_m: b.wave_height_m,
      sea_state_label: b.sea_state_label,
      tide_summary: b.tide_summary,
      tide_level_range_m: b.tide_level_range_m,
      current_tide_m: b.current_tide_m,
      tide_schedule: b.tide_schedule,
      overall_status: b.overall_status,
      best_landing_window: b.best_landing_window,
      tactical_summary: b.tactical_summary,
      category_assessments: b.category_assessments,
      hourly_slots: b.hourly_slots
    })),
    'assessment_date,beach_id'
  );

  return { synced: true, runId: runRow.id };
}
