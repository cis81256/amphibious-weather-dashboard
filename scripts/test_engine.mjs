/**
 * 評估引擎單元與情境測試
 * 驗證三種典型天候情境（平靜晴朗、東北季風強風大浪、雷雨低能見度）與藻礁地形阻絕規則
 */

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { calcCrosswind, evaluateBeachDay, evaluateVehicle } from './engine.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

async function readJson(rel) {
  return JSON.parse(await fs.readFile(path.join(ROOT, rel), 'utf-8'));
}

function makeDayWeather(overrides = {}) {
  const base = {
    weather_code: 'clear',
    weather_label: '晴朗',
    visibility_km: 15,
    rainfall_mm_hr: 0,
    has_lightning: false,
    avg_wind_speed_ms: 4.5,
    gust_wind_speed_ms: 6.0,
    wind_dir_deg: 150, // 正頂風（幾乎無側風）
    wave_height_m: 0.6,
    tide_summary: '滿潮 10:00 / 22:20・乾潮 03:50 / 16:10',
    tide_level_range_m: '-1.8m ~ +1.8m',
    current_tide_m: 1.8,
    tide_schedule: [],
    ...overrides
  };
  base.hourly_slots = Array.from({ length: 8 }, (_, i) => ({
    time_label: `${String(i * 3).padStart(2, '0')}:00–${String((i + 1) * 3).padStart(2, '0')}:00`,
    start_hour: i * 3,
    end_hour: (i + 1) * 3,
    avg_wind_speed_ms: base.avg_wind_speed_ms,
    wind_dir_deg: base.wind_dir_deg,
    wave_height_m: base.wave_height_m,
    visibility_km: base.visibility_km,
    rainfall_mm_hr: base.rainfall_mm_hr,
    has_lightning: base.has_lightning,
    tide_height_m: i === 3 ? 1.9 : -0.5 // 09:00-12:00 高潮
  }));
  return base;
}

async function runTests() {
  const [vehiclesData, beachesData, rules] = await Promise.all([
    readJson('data/vehicles.json'),
    readJson('data/beaches.json'),
    readJson('data/rules.json')
  ]);

  // 1. 側風分量數學驗證
  assert.equal(calcCrosswind(10, 150, 150), 0, '順/逆航向風側風應為 0');
  assert.equal(calcCrosswind(10, 60, 150), 10, '垂直航向風側風應等於全風速');

  const yongan = beachesData.beaches.find((b) => b.id === 'yongan-golden-coast');
  const datan = beachesData.beaches.find((b) => b.id === 'datan-algal-reef');

  // 2. 情境一：永安黃金海岸（沙岸）＋平靜晴朗＋高潮 -> 應為 blue（適合登陸）
  const calmRes = evaluateBeachDay(yongan, makeDayWeather({ wind_dir_deg: 122 }), vehiclesData, rules);
  assert.equal(calmRes.overall_status, 'blue', `平靜晴朗沙岸應為 blue，實際為 ${calmRes.overall_status}`);
  assert.ok(calmRes.best_landing_window.includes('09:00'), `最佳時窗應包含高潮 09:00，實際為 ${calmRes.best_landing_window}`);

  // 3. 情境二：強風巨浪（東北季風 18m/s, 浪高 3.0m） -> 應為 red（不適合登陸）
  const stormRes = evaluateBeachDay(
    yongan,
    makeDayWeather({ avg_wind_speed_ms: 18.0, wind_dir_deg: 32, wave_height_m: 3.0 }),
    vehiclesData,
    rules
  );
  assert.equal(stormRes.overall_status, 'red', `強風巨浪應為 red，實際為 ${stormRes.overall_status}`);
  assert.equal(stormRes.best_landing_window, '全日不建議登陸');

  // 4. 情境三：大潭藻礁海岸即使平靜晴朗，吃水艦艇與兩棲戰車仍受藻礁阻絕 -> 不應為 blue
  const reefRes = evaluateBeachDay(datan, makeDayWeather({ wind_dir_deg: 132 }), vehiclesData, rules);
  assert.notEqual(reefRes.overall_status, 'blue', '藻礁海岸不應整體判為 blue');
  const lstCat = reefRes.category_assessments.find((c) => c.category_id === 'lst');
  assert.equal(lstCat.status, 'red', '坦克登陸艦於藻礁海岸應為 red');

  // 5. 情境四：雷擊警報 -> 不應判為 blue，且 075/076 型兩棲攻擊艦應判 red
  const lightningRes = evaluateBeachDay(
    yongan,
    makeDayWeather({ has_lightning: true, wind_dir_deg: 122 }),
    vehiclesData,
    rules
  );
  assert.notEqual(lightningRes.overall_status, 'blue', '有雷擊警報時不應判為 blue');
  const lpdVehicles = lightningRes.category_assessments.find((c) => c.category_id === 'lpd_lhd').vehicles;
  const lhd = lpdVehicles.find((v) => v.vehicle_id === 'type-075');
  const lha076 = lpdVehicles.find((v) => v.vehicle_id === 'type-076');
  assert.equal(lhd.status, 'red', '075型遇雷擊應判 red');
  assert.equal(lha076.status, 'red', '076型遇雷擊應判 red');

  // 6. 情境五：急退潮坐灘風險（LST 即使當下水深夠，未來 3h 驟降 >0.5m 仍應降為 yellow）
  const lst072a = vehiclesData.vehicles.find((v) => v.id === 'type-072a');
  const ebbEval = evaluateVehicle(
    lst072a,
    yongan,
    {
      avg_wind_speed_ms: 4.5,
      wind_dir_deg: 122,
      wave_height_m: 0.6,
      visibility_km: 15,
      rainfall_mm_hr: 0,
      has_lightning: false,
      tide_height_m: 2.0,
      tide_delta_m: -0.9
    },
    rules
  );
  assert.equal(ebbEval.status, 'yellow', 'LST 遇急退潮應判 yellow');
  assert.ok(ebbEval.reasons.some((r) => r.includes('急退潮坐灘風險')), '應列出急退潮坐灘風險原因');

  // 7. 情境六：緩坡提前觸底風險（坡度 1:80 沙岸模擬 -> LST 應判 yellow）
  const gentleSandBeach = { ...yongan, slope_ratio: '1:80' };
  const slopeEval = evaluateVehicle(
    lst072a,
    gentleSandBeach,
    {
      avg_wind_speed_ms: 4.5,
      wind_dir_deg: 122,
      wave_height_m: 0.6,
      visibility_km: 15,
      rainfall_mm_hr: 0,
      has_lightning: false,
      tide_height_m: 2.0,
      tide_delta_m: 0.2
    },
    rules
  );
  assert.equal(slopeEval.status, 'yellow', 'LST 於 1:80 緩坡應判 yellow');
  assert.ok(slopeEval.reasons.some((r) => r.includes('緩坡提前觸底風險')), '應列出緩坡提前觸底風險原因');

  // 8. 情境七：05式兩棲戰車於低潮泥灘（許厝港）應標註低潮泥灘裸露；水橋級駁船於平靜沙岸應判 blue
  const xucuogang = beachesData.beaches.find((b) => b.id === 'xucuogang');
  const ztd05 = vehiclesData.vehicles.find((v) => v.id === 'ztd-05');
  const mudLowEval = evaluateVehicle(
    ztd05,
    xucuogang,
    {
      avg_wind_speed_ms: 4.0,
      wind_dir_deg: 150,
      wave_height_m: 0.5,
      visibility_km: 15,
      rainfall_mm_hr: 0,
      has_lightning: false,
      tide_height_m: -1.2
    },
    rules
  );
  assert.ok(mudLowEval.reasons.some((r) => r.includes('低潮泥灘裸露')), '05式低潮泥灘應標註低潮泥灘裸露');

  const shuiqiao = vehiclesData.vehicles.find((v) => v.id === 'shuiqiao-roro');
  const shuiqiaoCalm = evaluateVehicle(
    shuiqiao,
    yongan,
    {
      avg_wind_speed_ms: 5.0,
      wind_dir_deg: 122,
      wave_height_m: 0.8,
      visibility_km: 15,
      rainfall_mm_hr: 0,
      has_lightning: false,
      tide_height_m: -1.5
    },
    rules
  );
  assert.equal(shuiqiaoCalm.status, 'blue', '水橋級＋滾裝船於平靜沙岸（即使低潮）應可作業 (blue)');

  console.log('✅ 所有評估引擎測試（8/8）全數通過！');
}

runTests().catch((err) => {
  console.error('❌ 測試失敗:', err);
  process.exit(1);
});
