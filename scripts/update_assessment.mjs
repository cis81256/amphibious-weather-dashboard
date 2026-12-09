/**
 * 每日上午 06:00 自動更新主腳本
 * 1. 讀取本地知識庫 (data/vehicles.json, data/beaches.json, data/beaches.geojson, data/rules.json)
 * 2. 連線中央氣象署 Open Data API（若無金鑰則啟用寫實模擬推演模式）
 * 3. 執行評估運算引擎產出 8 段海岸完整評估結果
 * 4. 寫出靜態快照至 web/public/data/latest.json（供 GitHub Pages 直接讀取）
 * 5. 若有設定 Supabase 環境變數，同步寫入 Supabase 資料庫
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchWeatherForBeaches } from './cwa_client.mjs';
import { evaluateBeachDay } from './engine.mjs';
import { syncToSupabase } from './supabase_sync.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function getTaipeiDateString() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return fmt.format(now); // YYYY-MM-DD
}

function getTaipeiTimestampDisplay() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
  return `${fmt.format(now)} (UTC+8)`;
}

async function readJson(relPath) {
  const raw = await fs.readFile(path.join(ROOT, relPath), 'utf-8');
  return JSON.parse(raw);
}

async function loadDotEnvIfExists() {
  try {
    const raw = await fs.readFile(path.join(ROOT, '.env'), 'utf-8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim();
      if (key && !process.env[key]) {
        process.env[key] = val;
      }
    }
  } catch {
    // .env 不存在時略過（例如 GitHub Actions 環境直接使用 Secrets）
  }
}

async function main() {
  await loadDotEnvIfExists();
  const [vehiclesData, beachesData, beachesGeojson, rules] = await Promise.all([
    readJson('data/vehicles.json'),
    readJson('data/beaches.json'),
    readJson('data/beaches.geojson'),
    readJson('data/rules.json')
  ]);

  const assessmentDate = process.env.ASSESSMENT_DATE || getTaipeiDateString();
  const cwaApiKey = process.env.CWA_API_KEY || '';
  const supabaseUrl = process.env.SUPABASE_URL || '';
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

  console.log(`[${assessmentDate}] 開始執行天氣對敵登陸影響評估...`);

  const weatherResult = await fetchWeatherForBeaches(beachesData.beaches, assessmentDate, cwaApiKey);
  console.log(`資料來源: ${weatherResult.dataSource} (${weatherResult.status}) - ${weatherResult.note}`);

  const evaluatedBeaches = beachesData.beaches.map((beach) =>
    evaluateBeachDay(beach, weatherResult.weatherByBeach[beach.id], vehiclesData, rules)
  );

  const counts = {
    blue: evaluatedBeaches.filter((b) => b.overall_status === 'blue').length,
    yellow: evaluatedBeaches.filter((b) => b.overall_status === 'yellow').length,
    red: evaluatedBeaches.filter((b) => b.overall_status === 'red').length
  };

  const overallSummary = `竹圍至新豐紅毛港共 ${evaluatedBeaches.length} 段海岸：適合登陸 ${counts.blue} 段、勉強可以 ${counts.yellow} 段、不適合登陸 ${counts.red} 段。`;

  // 將評估狀態注入 GeoJSON properties，供 3D 地形圖直接著色
  const statusMap = new Map(evaluatedBeaches.map((b) => [b.beach_id, b]));
  const enrichedGeojson = {
    ...beachesGeojson,
    features: beachesGeojson.features.map((f) => {
      const ev = statusMap.get(f.properties.id);
      return {
        ...f,
        properties: {
          ...f.properties,
          overall_status: ev?.overall_status || 'yellow',
          avg_wind_speed_ms: ev?.avg_wind_speed_ms,
          wave_height_m: ev?.wave_height_m,
          best_landing_window: ev?.best_landing_window,
          tactical_summary: ev?.tactical_summary
        }
      };
    })
  };

  const snapshot = {
    assessment_date: assessmentDate,
    generated_at: new Date().toISOString(),
    generated_display: getTaipeiTimestampDisplay(),
    schedule_label: '每日 06:00 (UTC+8) 自動更新',
    data_source: weatherResult.dataSource,
    status: weatherResult.status,
    note: weatherResult.note,
    overall_summary: overallSummary,
    summary_counts: counts,
    categories: vehiclesData.categories,
    rules_summary: rules.status_levels,
    beaches: evaluatedBeaches,
    geojson: enrichedGeojson
  };

  const outDir = path.join(ROOT, 'web', 'public', 'data');
  await fs.mkdir(outDir, { recursive: true });
  const outPath = path.join(outDir, 'latest.json');
  await fs.writeFile(outPath, JSON.stringify(snapshot, null, 2), 'utf-8');
  console.log(`已寫入前端靜態評估快照: ${outPath}`);

  const syncRes = await syncToSupabase({
    supabaseUrl,
    serviceKey: supabaseServiceKey,
    vehiclesData,
    beachesData,
    beachesGeojson,
    snapshot
  });
  console.log(`Supabase 同步狀態:`, syncRes);
  console.log(`評估摘要: ${overallSummary}`);
}

main().catch((err) => {
  console.error('評估更新流程失敗:', err);
  process.exit(1);
});
