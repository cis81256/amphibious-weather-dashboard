/**
 * 原站 ThunderCard 轉接層與邊界條件測試（純 Node.js 22 ESM）
 * 獨立於套件本身測試，驗證原站真實資料、台灣時區、跨年、兩次高潮、跨午夜、0 值保留、缺值與無效資料攔截。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  normalizeClock,
  parseOptionalNumber,
  parseWindText,
  toTaipeiDateParts,
  toWeatherCard
} from '../web/src/cards/thunderCardAdapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

// 在乾淨沙箱載入已複製至原站 vendor 目錄的 thunder-card.js（不依賴暫存套件）
const engineSrc = fs.readFileSync(path.join(ROOT, 'web', 'src', 'vendor', 'thunder-card', 'thunder-card.js'), 'utf8');
const sandbox = { window: {}, globalThis: {} };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.runInNewContext(engineSrc, sandbox);
const ThunderCard = sandbox.ThunderCard;
assert.ok(ThunderCard && ThunderCard.version === '1.1.0', '原站 vendor/thunder-card/thunder-card.js 須為 1.1.0');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('=== 原站 ThunderCard 轉接層與邊界測試 ===');

const liveSnapshot = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'web', 'public', 'data', 'weather_card.json'), 'utf8')
);

test('1. 真實網站公開氣象快照轉接並通過 ThunderCard.analyze（含跨年預報）', () => {
  const card = toWeatherCard(liveSnapshot);
  assert.equal(card.location, liveSnapshot.hukou_weather.location);
  assert.equal(card.date, liveSnapshot.hukou_weather.trend_6d[0].date);
  assert.equal(card.low, liveSnapshot.hukou_weather.temp_min);
  assert.equal(card.high, liveSnapshot.hukou_weather.temp_max);
  assert.equal(card.rain, liveSnapshot.hukou_weather.rain_prob_pct);
  assert.equal(card.windSpeed, liveSnapshot.hukou_weather.wind_ms);
  assert.equal(card.coast?.location, '桃園觀音');
  assert.equal(card.coast?.sunrise, normalizeClock(liveSnapshot.hukou_weather.guanyin_sun_tide.sunrise));
  assert.equal(card.forecast?.at(-1)?.date, liveSnapshot.hukou_weather.trend_6d.at(-1).date);
  const analyzed = ThunderCard.analyze(card);
  assert.ok(['none', 'overlap', 'missing'].includes(analyzed.coast?.status));
  assert.ok(ThunderCard.nameFor(card, { theme: 'navy', layout: 'full', scale: 1 }).includes(card.location));
});

test('2. 台灣時區跨日換算（2026-12-31T16:30:00Z -> 2027-01-01 00:30）', () => {
  const parts = toTaipeiDateParts('2026-12-31T16:30:00Z');
  assert.ok(parts);
  assert.equal(parts.date, '2027-01-01');
  assert.equal(parts.time, '00:30');
  assert.equal(parts.display, '2027/01/01 00:30');
});

test('3. 連續切換日期（跨年日）不混入今日手動研判且誠實留空非當日缺項', () => {
  const dayLastIdx = liveSnapshot.hukou_weather.trend_6d.length - 1;
  const expectedLastDate = liveSnapshot.hukou_weather.trend_6d[dayLastIdx].date;
  const card = toWeatherCard(liveSnapshot, { selectedDayIndex: dayLastIdx });
  assert.equal(card.date, expectedLastDate);
  assert.equal(card.feelsLow, null);
  assert.equal(card.humidity, null);
  assert.equal(card.windLevel, null);
  assert.equal(card.heat, null);
  assert.deepEqual(card.coast, { location: '桃園觀音', sunrise: null, highTides: [] });
  assert.deepEqual(card.notes, []);
  assert.equal(card.takeaway, '');
  const analyzed = ThunderCard.analyze(card);
  assert.equal(analyzed.coast?.status, 'missing');
});

test('4. 兩次高潮重疊精算（06:37 與 10:03/21:52 -> 07:37–08:03；10:53/22:40 -> 07:53–08:53）', () => {
  const w1 = ThunderCard.windows({ sunrise: '06:37', highTides: ['10:03', '21:52'] });
  assert.equal(w1.status, 'overlap');
  assert.ok(w1.result.includes('07:37') && w1.result.includes('08:03'), `w1=${w1.result}`);

  const w2 = ThunderCard.windows({ sunrise: '06:37', highTides: ['10:53', '22:40'] });
  assert.equal(w2.status, 'overlap');
  assert.ok(w2.result.includes('07:53') && w2.result.includes('08:53'), `w2=${w2.result}`);
});

test('5. 跨午夜高潮（02:47 -> 前日 23:47 至今日 00:47）與無高潮資料不足', () => {
  const wMid = ThunderCard.windows({ sunrise: '06:33', highTides: ['02:47', '15:29'] });
  assert.equal(wMid.status, 'none');
  assert.ok(wMid.tides[0].period.includes('23:47') && wMid.tides[0].period.includes('00:47'), `period=${wMid.tides[0].period}`);

  const wMiss = ThunderCard.windows({ sunrise: '06:38', highTides: [] });
  assert.equal(wMiss.status, 'missing');
});

test('6. 數字邊界：保留 0、空字串轉 null、101% 與 high<low 必須拒絕', () => {
  assert.equal(parseOptionalNumber(0), 0);
  assert.equal(parseOptionalNumber('0'), 0);
  assert.equal(parseOptionalNumber(''), null);
  assert.equal(parseOptionalNumber(null), null);
  assert.deepEqual(parseWindText('東北 0級'), { windDirection: '東北', windLevel: 0 });
  assert.deepEqual(parseWindText(''), { windDirection: '', windLevel: null });

  const zeroSnap = structuredClone(liveSnapshot);
  zeroSnap.hukou_weather.rain_prob_pct = 0;
  zeroSnap.hukou_weather.temp_min = 0;
  zeroSnap.hukou_weather.wind_ms = 0;
  const zeroCard = toWeatherCard(zeroSnap);
  assert.equal(zeroCard.rain, 0);
  assert.equal(zeroCard.low, 0);
  assert.equal(zeroCard.windSpeed, 0);
  ThunderCard.analyze(zeroCard);

  const badRainSnap = structuredClone(liveSnapshot);
  badRainSnap.hukou_weather.rain_prob_pct = 101;
  assert.throws(() => ThunderCard.analyze(toWeatherCard(badRainSnap)), /降雨|100|0/);

  const badTempSnap = structuredClone(liveSnapshot);
  badTempSnap.hukou_weather.temp_min = 25;
  badTempSnap.hukou_weather.temp_max = 12;
  assert.throws(() => ThunderCard.analyze(toWeatherCard(badTempSnap)), /高|低|溫/);
});

test('7. 科長手動修改研判與一句提醒優先保留', () => {
  const card = toWeatherCard(liveSnapshot, {
    notes: ['第一條自訂研判', '第二條自訂研判'],
    takeaway: '全體官兵注意防寒保暖'
  });
  assert.deepEqual(card.notes, ['第一條自訂研判', '第二條自訂研判']);
  assert.equal(card.takeaway, '全體官兵注意防寒保暖');
});

test('8. 1.1.0 六款風格清單、中文風格檔名後綴與自訂檔名保留', () => {
  const expectedThemes = {
    navy: '深藍',
    paper: '白底',
    field: '陸軍野戰',
    coast: '海岸晨光',
    press: '氣象公報',
    night: '夜間儀表'
  };
  for (const [key, label] of Object.entries(expectedThemes)) {
    assert.equal(ThunderCard.themes[key], label, `主題 ${key} 標籤不符`);
  }

  const card = toWeatherCard(liveSnapshot);
  for (const [key, zhSuffix] of [
    ['field', '陸軍野戰'],
    ['coast', '海岸晨光'],
    ['press', '氣象公報'],
    ['night', '夜間儀表']
  ]) {
    const fullName = ThunderCard.nameFor(card, { theme: key, layout: 'full', scale: 1 });
    const briefName = ThunderCard.nameFor(card, { theme: key, layout: 'brief', scale: 2 });
    assert.ok(fullName.includes(zhSuffix), `fullName 缺少中文風格後綴: ${fullName}`);
    assert.ok(briefName.includes(zhSuffix), `briefName 缺少中文風格後綴: ${briefName}`);
  }

  const custom = ThunderCard.nameFor(card, { theme: 'field', filename: '自訂檔名.png' });
  assert.equal(custom, '自訂檔名.png');
});

console.log(`✅ 原站 ThunderCard 轉接層與邊界測試（${passed}/${passed}）全數通過！`);
