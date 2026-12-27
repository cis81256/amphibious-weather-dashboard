import type { DailySnapshot } from '../types';

/**
 * 載入最新每日評估資料：
 * 1. 若有設定 VITE_SUPABASE_URL 與 VITE_SUPABASE_ANON_KEY，優先嘗試從 Supabase 讀取最新一日資料
 * 2. 否則（或離線/尚未設定時）自動降級讀取靜態快照 ./data/latest.json
 */
export async function loadLatestAssessment(): Promise<DailySnapshot> {
  const staticUrl = `${import.meta.env.BASE_URL}data/latest.json`;
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

  if (supabaseUrl && supabaseAnonKey) {
    try {
      const headers: Record<string, string> = {
        apikey: supabaseAnonKey
      };
      // 相容舊版 JWT anon key 與新版 sb_publishable_ key
      if (supabaseAnonKey.startsWith('eyJ')) {
        headers.Authorization = `Bearer ${supabaseAnonKey}`;
      }

      const runRes = await fetch(
        `${supabaseUrl.replace(/\/$/, '')}/rest/v1/daily_runs?select=*&order=assessment_date.desc&limit=1`,
        { headers }
      );

      if (runRes.ok) {
        const runs = await runRes.json();
        if (runs.length > 0) {
          const latestRun = runs[0];
          const [assessmentsRes, beachesRes, categoriesRes, vehiclesRes] = await Promise.all([
            fetch(
              `${supabaseUrl.replace(/\/$/, '')}/rest/v1/daily_beach_assessments?select=*&run_id=eq.${latestRun.id}`,
              { headers }
            ),
            fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/beaches?select=*&order=sort_order.asc`, { headers }),
            fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/vehicle_categories?select=*&order=sort_order.asc`, {
              headers
            }),
            fetch(`${supabaseUrl.replace(/\/$/, '')}/rest/v1/vehicles?select=*`, { headers })
          ]);

          if (assessmentsRes.ok && beachesRes.ok && categoriesRes.ok) {
            const [assessments, beachesMeta, categories, vehiclesCatalog] = await Promise.all([
              assessmentsRes.json(),
              beachesRes.json(),
              categoriesRes.json(),
              vehiclesRes.ok ? vehiclesRes.json() : Promise.resolve([])
            ]);

            const metaMap = new Map<string, any>(beachesMeta.map((b: any) => [b.id, b]));
            const mergedBeaches = assessments
              .map((a: any) => {
                const m = metaMap.get(a.beach_id) || {};
                return {
                  ...a,
                  order: m.sort_order ?? 99,
                  zone: m.zone ?? undefined,
                  zone_label: m.zone_label ?? undefined,
                  beach_name: m.name ?? a.beach_id,
                  short_name: m.short_name ?? a.beach_id,
                  county: m.county ?? '',
                  township: m.township ?? '',
                  substrate: m.substrate ?? '',
                  substrate_label: m.substrate_label ?? '',
                  center: { lat: m.center_lat ?? 25.0, lng: m.center_lng ?? 121.0 },
                  beaufort_scale: windToBeaufort(a.avg_wind_speed_ms)
                };
              })
              .sort((a: any, b: any) => a.order - b.order);

            // 若靜態快照已擴展為 21 段海岸而 Supabase 尚未完成首輪同步，先使用完整靜態快照
            if (mergedBeaches.length < 21) {
              const staticCheck = await fetch(staticUrl, { cache: 'no-cache' });
              if (staticCheck.ok) {
                const staticData = await staticCheck.json();
                if (Array.isArray(staticData.beaches) && staticData.beaches.length > mergedBeaches.length) {
                  return staticData;
                }
              }
            }

            const geojson: GeoJSON.FeatureCollection = {
              type: 'FeatureCollection',
              features: mergedBeaches.map((b: any) => ({
                type: 'Feature',
                properties: {
                  id: b.beach_id,
                  order: b.order,
                  name: b.beach_name,
                  short_name: b.short_name,
                  township: `${b.county}${b.township}`,
                  overall_status: b.overall_status,
                  avg_wind_speed_ms: b.avg_wind_speed_ms,
                  wave_height_m: b.wave_height_m,
                  best_landing_window: b.best_landing_window,
                  tactical_summary: b.tactical_summary
                },
                geometry: metaMap.get(b.beach_id)?.geometry_geojson
              }))
            };

            const counts = {
              blue: mergedBeaches.filter((b: any) => b.overall_status === 'blue').length,
              yellow: mergedBeaches.filter((b: any) => b.overall_status === 'yellow').length,
              red: mergedBeaches.filter((b: any) => b.overall_status === 'red').length
            };

            let forecastDays = Array.isArray(latestRun.raw_meta?.forecast_days)
              ? latestRun.raw_meta.forecast_days
              : undefined;

            // 容錯保底：若 Supabase 最新一筆暫無 7 日預報（例如舊版 Edge Function 寫入），自動由靜態快照補齊未來日期
            if (!forecastDays || forecastDays.length < 2) {
              try {
                const fallbackRes = await fetch(staticUrl, { cache: 'no-cache' });
                if (fallbackRes.ok) {
                  const fallbackData = await fallbackRes.json();
                  if (Array.isArray(fallbackData.forecast_days) && fallbackData.forecast_days.length > 1) {
                    const futureFromStatic = fallbackData.forecast_days.filter(
                      (d: any) => d.date > latestRun.assessment_date
                    );
                    const wd = new Intl.DateTimeFormat('zh-TW', {
                      timeZone: 'Asia/Taipei',
                      weekday: 'short'
                    }).format(new Date(`${latestRun.assessment_date}T12:00:00+08:00`));
                    forecastDays = [
                      {
                        date: latestRun.assessment_date,
                        day_offset: 0,
                        weekday: wd,
                        label: `今日 (${latestRun.assessment_date.slice(5)} ${wd})`,
                        summary_counts: counts,
                        overall_summary: latestRun.overall_summary,
                        beaches: mergedBeaches
                      },
                      ...futureFromStatic
                    ].slice(0, 7);
                  }
                }
              } catch {
                // 略過補齊錯誤
              }
            }

            return {
              assessment_date: latestRun.assessment_date,
              generated_at: latestRun.generated_at,
              generated_display: formatTaipeiTime(latestRun.generated_at),
              schedule_label: '每日 06:00 (UTC+8) 自動更新',
              data_source: `${latestRun.data_source} (Supabase)`,
              status: latestRun.status,
              note: latestRun.raw_meta?.note || '資料由 Supabase 雲端資料庫即時載入',
              overall_summary: latestRun.overall_summary,
              summary_counts: counts,
              categories,
              vehicles_catalog: vehiclesCatalog,
              beaches_meta: beachesMeta,
              beaches: mergedBeaches,
              forecast_days: forecastDays,
              geojson
            };
          }
        }
      }
    } catch (err) {
      console.warn('Supabase 載入失敗，改用靜態快照:', err);
    }
  }

  const res = await fetch(staticUrl, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`無法載入評估資料 (${res.status})`);
  }
  return res.json();
}

/**
 * 判斷目前資料是否早於「最新一次台灣時間 06:00」基準：
 * - 若現在台灣時間 >= 06:00，基準為「今日 06:00」
 * - 若現在台灣時間 < 06:00，基準為「昨日 06:00」
 */
export function isDataStaleForTaipei0600(generatedAtIso: string): boolean {
  try {
    const now = new Date();
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      hour12: false
    });
    const parts = Object.fromEntries(fmt.formatToParts(now).map((p) => [p.type, p.value]));
    const today0600 = new Date(`${parts.year}-${parts.month}-${parts.day}T06:00:00+08:00`);
    const cutoff = parseInt(parts.hour, 10) >= 6
      ? today0600
      : new Date(today0600.getTime() - 24 * 60 * 60 * 1000);
    return new Date(generatedAtIso).getTime() < cutoff.getTime();
  } catch {
    return false;
  }
}

/**
 * 呼叫 Supabase Edge Function (refresh-assessment) 執行即時氣象抓取與入庫
 */
export async function triggerRemoteRefresh(force = false): Promise<{
  ok: boolean;
  updated: boolean;
  message: string;
}> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!supabaseUrl || !supabaseAnonKey) {
    return { ok: false, updated: false, message: '未設定 Supabase 連線資訊' };
  }

  try {
    const headers: Record<string, string> = {
      apikey: supabaseAnonKey,
      'Content-Type': 'application/json'
    };
    if (supabaseAnonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${supabaseAnonKey}`;
    }
    const res = await fetch(`${supabaseUrl.replace(/\/$/, '')}/functions/v1/refresh-assessment`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ force })
    });
    if (!res.ok) {
      return { ok: false, updated: false, message: `雲端更新端點回應 HTTP ${res.status}` };
    }
    const json = await res.json();
    return {
      ok: true,
      updated: Boolean(json.updated),
      message: json.updated ? '已即時連線氣象署完成更新' : '後端資料庫已是最新資料'
    };
  } catch (err) {
    return {
      ok: false,
      updated: false,
      message: err instanceof Error ? err.message : '無法連線自動更新服務'
    };
  }
}

function windToBeaufort(ms: number): number {
  const limits = [0.3, 1.6, 3.4, 5.5, 8.0, 10.8, 13.9, 17.2, 20.8, 24.5, 28.5, 32.7];
  for (let i = 0; i < limits.length; i++) {
    if (ms < limits[i]) return i;
  }
  return 12;
}

function formatTaipeiTime(iso: string): string {
  try {
    const fmt = new Intl.DateTimeFormat('zh-TW', {
      timeZone: 'Asia/Taipei',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
    return `${fmt.format(new Date(iso))} (UTC+8)`;
  } catch {
    return iso;
  }
}
