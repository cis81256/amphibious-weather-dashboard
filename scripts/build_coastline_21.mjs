/**
 * Build 21 continuous real MOI coastline segments from:
 *   Start: 新竹鹽港溪以北 (24.7565°N, 120.9060°E)
 *   End:   宜蘭東澳南溪口 (24.5130°N, 121.8420°E)
 * using MOI taiwan-atlas nation-10t TopoJSON (same authoritative source as v1).
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function decodeTopojsonMainRing(topo) {
  const { scale, translate } = topo.transform;
  const decodedArcs = topo.arcs.map((arc) => {
    let x = 0;
    let y = 0;
    return arc.map(([dx, dy]) => {
      x += dx;
      y += dy;
      return [
        Number((x * scale[0] + translate[0]).toFixed(6)),
        Number((y * scale[1] + translate[1]).toFixed(6))
      ];
    });
  });

  const getArc = (idx) => {
    if (idx >= 0) return decodedArcs[idx];
    return [...decodedArcs[~idx]].reverse();
  };

  const geom = topo.objects.nation.geometries[0];
  let bestRing = [];
  const polygons = geom.type === 'MultiPolygon' ? geom.arcs : [geom.arcs];
  for (const poly of polygons) {
    const outerArcIds = poly[0];
    const ring = [];
    for (const id of outerArcIds) {
      const pts = getArc(id);
      if (ring.length > 0) pts.shift();
      ring.push(...pts);
    }
    if (ring.length > bestRing.length) bestRing = ring;
  }

  // Ensure ring is oriented CLOCKWISE (signed area < 0 in lon/lat)
  let area2 = 0;
  for (let i = 0; i < bestRing.length - 1; i += 1) {
    const [x1, y1] = bestRing[i];
    const [x2, y2] = bestRing[i + 1];
    area2 += x1 * y2 - x2 * y1;
  }
  if (area2 > 0) bestRing.reverse();
  return bestRing;
}

function haversineKm([lon1, lat1], [lon2, lat2]) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function bearingDeg([lon1, lat1], [lon2, lat2]) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(dLon);
  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}

function nearestIndex(ring, targetLon, targetLat) {
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < ring.length; i += 1) {
    const d = haversineKm(ring[i], [targetLon, targetLat]);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return { idx: bestIdx, distKm: bestDist };
}

function extractClockwiseArc(ring, startIdx, endIdx) {
  const pts = [];
  let i = startIdx;
  const n = ring.length;
  for (let guard = 0; guard <= n; guard += 1) {
    pts.push(ring[i]);
    if (i === endIdx) break;
    i = (i + 1) % n;
  }
  return pts;
}

// 22 clockwise boundary waypoints defining 21 continuous segments:
// Start: 新竹鹽港溪口 (120.906, 24.7565) -> End: 宜蘭東澳南溪口 (121.842, 24.513)
const BOUNDARIES = [
  [120.906, 24.7565], // 0: 鹽港溪口 (Start)
  [120.921, 24.812],  // 1: 客雅溪口／南寮南側
  [120.962, 24.9106], // 2: 新豐紅毛港南端 (Exact v1 boundary)
  [120.9747, 24.9332], // 3: 新豐／蚵間界 (Exact v1 boundary)
  [120.997, 24.9574], // 4: 蚵間／永安界 (Exact v1 boundary)
  [121.0236, 25.0122], // 5: 永安／大潭界 (Exact v1 boundary)
  [121.066, 25.0493], // 6: 大潭／觀音界 (Exact v1 boundary)
  [121.1052, 25.0692], // 7: 觀音／草漯界 (Exact v1 boundary)
  [121.1572, 25.0844], // 8: 草漯／許厝港界 (Exact v1 boundary)
  [121.1972, 25.1023], // 9: 許厝港／竹圍界 (Exact v1 boundary)
  [121.244, 25.1186], // 10: 竹圍漁港北端 (Exact v1 boundary)
  [121.348, 25.134],  // 11: 林口下福／臺北港南界
  [121.423, 25.174],  // 12: 淡水河口（八里／淡水界）
  [121.498, 25.274],  // 13: 三芝淺水灣／白沙灣界
  [121.617, 25.292],  // 14: 石門／金山界
  [121.707, 25.175],  // 15: 萬里翡翠灣／基隆外木山界
  [121.868, 25.125],  // 16: 瑞芳深澳鼻頭／貢寮界
  [121.976, 24.978],  // 17: 三貂角萊萊／宜蘭頭城石城界
  [121.825, 24.832],  // 18: 烏石港頭城／竹安壯圍界
  [121.832, 24.714],  // 19: 蘭陽溪口（壯圍／五結界）
  [121.862, 24.614],  // 20: 五結利澤無尾港／蘇澳北界
  [121.842, 24.513]   // 21: 宜蘭東澳南溪口 (End)
];

const SEGMENT_DEFS = [
  {
    id: 'xiangshan-yangang',
    zone: 'hsinchu',
    zone_label: '新竹區',
    name: '鹽港溪口／香山溼地（以北）',
    short_name: '鹽港溪／香山',
    county: '新竹市',
    township: '香山區',
    substrate: 'mudflat',
    substrate_label: '寬廣泥沙潮間帶／溼地',
    slope_ratio: '1:110',
    mean_nearshore_depth_m: 0.8,
    tidal_range_m: 4.5,
    cwa_mapping: {
      forecast_county: '新竹市',
      forecast_township: '香山區',
      tide_station: '新竹市香山區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新竹'
    },
    terrain_notes: '本次防務範圍西南起點（鹽港溪以北），香山溼地潮間帶極為寬廣平緩，低潮裸露逾數百公尺，重裝車輛陷車風險極高，僅氣墊艇具越灘條件。'
  },
  {
    id: 'nanliao-zhubei',
    zone: 'hsinchu',
    zone_label: '新竹區',
    name: '南寮漁港／頭前溪口（竹北新月沙灣）',
    short_name: '南寮／新月沙灣',
    county: '新竹市',
    township: '北區',
    substrate: 'sand',
    substrate_label: '開闊沙岸／漁港突堤',
    slope_ratio: '1:55',
    mean_nearshore_depth_m: 1.4,
    tidal_range_m: 4.4,
    cwa_mapping: {
      forecast_county: '新竹市',
      forecast_township: '北區',
      tide_station: '新竹市北區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新竹'
    },
    terrain_notes: '涵蓋南寮漁港、頭前溪出海口與竹北新月沙灣，沙灘開闊且緊鄰快速道路，但冬季九降風與強側風顯著，潮差逾 4 公尺。'
  },
  {
    id: 'xinfeng-hongmaogang',
    zone: 'hsinchu',
    zone_label: '新竹區',
    name: '坡頭漁港／新豐紅毛港',
    short_name: '新豐紅毛港',
    county: '新竹縣',
    township: '新豐鄉',
    substrate: 'mudflat',
    substrate_label: '紅樹林泥灘／小型漁港',
    slope_ratio: '1:80',
    mean_nearshore_depth_m: 1.0,
    tidal_range_m: 4.3,
    cwa_mapping: {
      forecast_county: '新竹縣',
      forecast_township: '新豐鄉',
      tide_station: '新竹縣新豐鄉',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新竹'
    },
    terrain_notes: '潮差極大且紅毛港周邊為紅樹林泥灘與河口淺灘，退潮時水深不足，僅高潮位漁港周邊或氣墊艇具作業條件。'
  },
  {
    id: 'kejian-fuxing',
    zone: 'taoyuan',
    zone_label: '桃園區',
    name: '新屋蚵間／福興溪出海口',
    short_name: '蚵間／福興溪口',
    county: '桃園市',
    township: '新屋區',
    substrate: 'gravel',
    substrate_label: '沙礫海岸／石滬與消波塊',
    slope_ratio: '1:60',
    mean_nearshore_depth_m: 1.2,
    tidal_range_m: 4.2,
    cwa_mapping: {
      forecast_county: '桃園市',
      forecast_township: '新屋區',
      tide_station: '桃園市新屋區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新屋'
    },
    terrain_notes: '沿岸分布礫石灘、石滬遺跡與局部消波塊，大型坦克登陸艦搶灘受限，小型登陸艇與兩棲戰車須避開障礙區。'
  },
  {
    id: 'yongan-golden-coast',
    zone: 'taoyuan',
    zone_label: '桃園區',
    name: '永安漁港／黃金海岸（新屋沙灘）',
    short_name: '永安／黃金海岸',
    county: '桃園市',
    township: '新屋區',
    substrate: 'sand',
    substrate_label: '平緩沙岸／漁港突堤',
    slope_ratio: '1:45',
    mean_nearshore_depth_m: 1.7,
    tidal_range_m: 4.1,
    cwa_mapping: {
      forecast_county: '桃園市',
      forecast_township: '新屋區',
      tide_station: '桃園市新屋區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新屋'
    },
    terrain_notes: '開闊沙岸搭配漁港設施，潮差逾 4 公尺，高潮與低潮水深差異極大，最佳登陸窗口高度集中於漲潮至滿潮時段。'
  },
  {
    id: 'datan-algal-reef',
    zone: 'taoyuan',
    zone_label: '桃園區',
    name: '大潭／觀塘藻礁海岸',
    short_name: '大潭藻礁',
    county: '桃園市',
    township: '觀音區',
    substrate: 'shallow_reef',
    substrate_label: '礁岩藻礁／人工港堤',
    slope_ratio: '1:65',
    mean_nearshore_depth_m: 1.1,
    tidal_range_m: 3.9,
    cwa_mapping: {
      forecast_county: '桃園市',
      forecast_township: '觀音區',
      tide_station: '桃園市觀音區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新屋'
    },
    terrain_notes: '廣布礁岩與多孔隙藻礁地形，對船底與兩棲裝甲車履帶具高毀損風險，僅高潮位或氣墊艇具局部越障可能。'
  },
  {
    id: 'guanyin-beach',
    zone: 'taoyuan',
    zone_label: '桃園區',
    name: '觀音海岸／觀音海水浴場',
    short_name: '觀音海岸',
    county: '桃園市',
    township: '觀音區',
    substrate: 'sand',
    substrate_label: '開闊沙岸／局部護岸',
    slope_ratio: '1:50',
    mean_nearshore_depth_m: 1.6,
    tidal_range_m: 3.8,
    cwa_mapping: {
      forecast_county: '桃園市',
      forecast_township: '觀音區',
      tide_station: '桃園市觀音區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新屋'
    },
    terrain_notes: '沙岸平緩且鄰近濱海幹道，適合於平靜海象與高潮位執行兩棲登陸，但仍受強側風與近岸湧浪制約。'
  },
  {
    id: 'caota-dunes',
    zone: 'taoyuan',
    zone_label: '桃園區',
    name: '草漯沙丘（潮音海至白玉段）',
    short_name: '草漯沙丘',
    county: '桃園市',
    township: '觀音區',
    substrate: 'sand',
    substrate_label: '平緩沙岸／高大沙丘',
    slope_ratio: '1:45',
    mean_nearshore_depth_m: 1.5,
    tidal_range_m: 3.7,
    cwa_mapping: {
      forecast_county: '桃園市',
      forecast_township: '觀音區',
      tide_station: '桃園市觀音區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新屋'
    },
    terrain_notes: '寬闊連續沙灘為傳統關注搶灘段，但風蝕沙丘與風力發電機林立，東北季風期間風速強且側風影響劇烈。'
  },
  {
    id: 'xucuogang',
    zone: 'taoyuan',
    zone_label: '桃園區',
    name: '老街溪出海口／許厝港溼地',
    short_name: '老街溪／許厝港',
    county: '桃園市',
    township: '大園區',
    substrate: 'mudflat',
    substrate_label: '河口泥沙溼地／寬廣潮間帶',
    slope_ratio: '1:100',
    mean_nearshore_depth_m: 0.9,
    tidal_range_m: 3.5,
    cwa_mapping: {
      forecast_county: '桃園市',
      forecast_township: '大園區',
      tide_station: '桃園市大園區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新屋'
    },
    terrain_notes: '河口軟泥濕地與極緩坡潮間帶，低潮時淺灘外露寬達數百公尺，吃水艦艇與履帶車輛易擱淺或陷車，僅氣墊艇較具通行性。'
  },
  {
    id: 'zhuwei-shalun',
    zone: 'taoyuan',
    zone_label: '桃園區',
    name: '竹圍漁港／沙崙海灘',
    short_name: '竹圍漁港',
    county: '桃園市',
    township: '大園區',
    substrate: 'sand',
    substrate_label: '開闊沙灘／漁港突堤',
    slope_ratio: '1:50',
    mean_nearshore_depth_m: 1.6,
    tidal_range_m: 3.4,
    cwa_mapping: {
      forecast_county: '桃園市',
      forecast_township: '大園區',
      tide_station: '桃園市大園區',
      buoy_station: '新竹浮標',
      buoy_id: '46757B',
      obs_station: '新屋'
    },
    terrain_notes: '緊鄰桃園機場與漁港突堤，東北季風期與海岸線呈小夾角，對垂直搶灘載具形成顯著側風。'
  },
  {
    id: 'haihu-linkou',
    zone: 'north_coast',
    zone_label: '林口／北海岸',
    name: '海湖海灘／林口下福海岸',
    short_name: '海湖／林口',
    county: '桃園市',
    township: '蘆竹區',
    substrate: 'sand',
    substrate_label: '沙礫灘／緊鄰台地幹道',
    slope_ratio: '1:45',
    mean_nearshore_depth_m: 1.6,
    tidal_range_m: 3.1,
    cwa_mapping: {
      forecast_county: '桃園市',
      forecast_township: '蘆竹區',
      tide_station: '新北市林口區',
      buoy_station: '富貴角浮標',
      buoy_id: 'C6AH2',
      obs_station: '淡水'
    },
    terrain_notes: '涵蓋蘆竹海湖至林口發電廠一線，距桃園機場與林口台地極近；冬季東北季風湧浪直接拍岸，浪高易突破兩棲門檻。'
  },
  {
    id: 'bali-taipei-port',
    zone: 'north_coast',
    zone_label: '林口／北海岸',
    name: '臺北港／八里淡水河口',
    short_name: '八里／臺北港',
    county: '新北市',
    township: '八里區',
    substrate: 'sand',
    substrate_label: '深水商港防波堤／沙灘',
    slope_ratio: '1:48',
    mean_nearshore_depth_m: 1.8,
    tidal_range_m: 2.8,
    cwa_mapping: {
      forecast_county: '新北市',
      forecast_township: '八里區',
      tide_station: '新北市淡水區',
      buoy_station: '富貴角浮標',
      buoy_id: 'C6AH2',
      obs_station: '淡水'
    },
    terrain_notes: '淡水河口南岸要衝與臺北港深水碼頭，戰略價值高但河口沙洲流向複雜，且冬季風浪偏大。'
  },
  {
    id: 'tamsui-sanzhi',
    zone: 'north_coast',
    zone_label: '林口／北海岸',
    name: '淡水沙崙／三芝淺水灣',
    short_name: '淡水／淺水灣',
    county: '新北市',
    township: '淡水區',
    substrate: 'sand',
    substrate_label: '灣澳沙灘／局部礁石',
    slope_ratio: '1:48',
    mean_nearshore_depth_m: 1.5,
    tidal_range_m: 2.5,
    cwa_mapping: {
      forecast_county: '新北市',
      forecast_township: '淡水區',
      tide_station: '新北市淡水區',
      buoy_station: '富貴角浮標',
      buoy_id: 'C6AH2',
      obs_station: '淡水'
    },
    terrain_notes: '淡水河北岸沙崙海灘延伸至三芝淺水灣，正對東北／偏北季風迎風面，冬季湧浪與低雲顯著。'
  },
  {
    id: 'shimen-baishawan',
    zone: 'north_coast',
    zone_label: '林口／北海岸',
    name: '白沙灣／富貴角—石門海岸',
    short_name: '白沙灣／富貴角',
    county: '新北市',
    township: '石門區',
    substrate: 'shallow_reef',
    substrate_label: '礁岩藻礁／灣澳沙灘交錯',
    slope_ratio: '1:40',
    mean_nearshore_depth_m: 1.3,
    tidal_range_m: 1.8,
    cwa_mapping: {
      forecast_county: '新北市',
      forecast_township: '石門區',
      tide_station: '新北市石門區',
      buoy_station: '富貴角浮標',
      buoy_id: 'C6AH2',
      obs_station: '富貴角'
    },
    terrain_notes: '臺灣極北富貴角岬角與老梅石槽礁岩帶，僅白沙灣為局部沙灘；冬季風浪為北臺灣最劇烈區段之一。'
  },
  {
    id: 'jinshan-wanli',
    zone: 'north_coast',
    zone_label: '林口／北海岸',
    name: '金山中角灣／萬里翡翠灣',
    short_name: '金山／翡翠灣',
    county: '新北市',
    township: '金山區',
    substrate: 'sand',
    substrate_label: '開闊弧形沙灘／岬角',
    slope_ratio: '1:42',
    mean_nearshore_depth_m: 1.7,
    tidal_range_m: 1.2,
    cwa_mapping: {
      forecast_county: '新北市',
      forecast_township: '金山區',
      tide_station: '新北市金山區',
      buoy_station: '龍洞浮標',
      buoy_id: '46694A',
      obs_station: '基隆'
    },
    terrain_notes: '北海岸規模最大連續沙灘群（中角灣、金山沙灘、翡翠灣），可銜接陽金／基金公路，惟冬季迎風大浪頻繁。'
  },
  {
    id: 'keelung-ruifang',
    zone: 'keelung_ne',
    zone_label: '基隆／東北角',
    name: '基隆港外木山／瑞芳深澳海岸',
    short_name: '基隆／瑞芳',
    county: '基隆市',
    township: '中正區',
    substrate: 'shallow_reef',
    substrate_label: '陡峭岩岸／港埠岬灣',
    slope_ratio: '1:30',
    mean_nearshore_depth_m: 2.0,
    tidal_range_m: 1.0,
    cwa_mapping: {
      forecast_county: '基隆市',
      forecast_township: '中正區',
      tide_station: '基隆市',
      buoy_station: '龍洞浮標',
      buoy_id: '46694A',
      obs_station: '基隆'
    },
    terrain_notes: '以基隆港深水港埠與和平島、深澳、南雅岩岸地形為主，缺乏開闊登陸沙灘，傳統搶灘受礁岩地形強烈阻絕。'
  },
  {
    id: 'gongliao-fulong',
    zone: 'keelung_ne',
    zone_label: '基隆／東北角',
    name: '貢寮鹽寮／福隆沙灘（至三貂角）',
    short_name: '鹽寮／福隆',
    county: '新北市',
    township: '貢寮區',
    substrate: 'sand',
    substrate_label: '開闊金色沙灘／河口沙洲',
    slope_ratio: '1:40',
    mean_nearshore_depth_m: 1.8,
    tidal_range_m: 1.1,
    cwa_mapping: {
      forecast_county: '新北市',
      forecast_township: '貢寮區',
      tide_station: '新北市貢寮區',
      buoy_station: '龍洞浮標',
      buoy_id: '46694A',
      obs_station: '貢寮'
    },
    terrain_notes: '東北角最長連續沙灘（鹽寮—福隆），後接臺 2 線與鐵路幹道；正對東北向太平洋長浪，冬季有效浪高常逾 2 公尺。'
  },
  {
    id: 'toucheng-waiao',
    zone: 'yilan',
    zone_label: '宜蘭／東澳',
    name: '頭城大溪／外澳—烏石港沙灘',
    short_name: '頭城／外澳',
    county: '宜蘭縣',
    township: '頭城鎮',
    substrate: 'sand',
    substrate_label: '平緩黑沙灘／漁港突堤',
    slope_ratio: '1:42',
    mean_nearshore_depth_m: 1.7,
    tidal_range_m: 1.2,
    cwa_mapping: {
      forecast_county: '宜蘭縣',
      forecast_township: '頭城鎮',
      tide_station: '宜蘭縣頭城鎮',
      buoy_station: '龜山島浮標',
      buoy_id: 'WRA007',
      obs_station: '宜蘭'
    },
    terrain_notes: '蘭陽平原北端門戶（外澳至烏石港開闊沙灘），鄰近國道 5 號頭城交流道，受太平洋東向長浪與龜山島繞射波影響。'
  },
  {
    id: 'zhuangwei-lanyang',
    zone: 'yilan',
    zone_label: '宜蘭／東澳',
    name: '竹安河口／壯圍—蘭陽溪口沙灘',
    short_name: '壯圍／蘭陽溪口',
    county: '宜蘭縣',
    township: '壯圍鄉',
    substrate: 'sand',
    substrate_label: '筆直開闊沙岸／河口沙洲',
    slope_ratio: '1:45',
    mean_nearshore_depth_m: 1.6,
    tidal_range_m: 1.2,
    cwa_mapping: {
      forecast_county: '宜蘭縣',
      forecast_township: '壯圍鄉',
      tide_station: '宜蘭縣壯圍鄉',
      buoy_station: '龜山島浮標',
      buoy_id: 'WRA007',
      obs_station: '宜蘭'
    },
    terrain_notes: '蘭陽平原中段筆直寬闊沙灘，腹地平坦開闊；但面向太平洋湧浪無遮蔽，碎波帶強且秋冬多雨低能見度。'
  },
  {
    id: 'wujie-lize',
    zone: 'yilan',
    zone_label: '宜蘭／東澳',
    name: '五結利澤簡／冬山河口—蘇澳北岸',
    short_name: '五結／利澤簡',
    county: '宜蘭縣',
    township: '五結鄉',
    substrate: 'sand',
    substrate_label: '開闊沙岸／沙丘與保安林',
    slope_ratio: '1:42',
    mean_nearshore_depth_m: 1.7,
    tidal_range_m: 1.2,
    cwa_mapping: {
      forecast_county: '宜蘭縣',
      forecast_township: '五結鄉',
      tide_station: '宜蘭縣五結鄉',
      buoy_station: '龜山島浮標',
      buoy_id: 'WRA007',
      obs_station: '蘇澳'
    },
    terrain_notes: '蘭陽溪以南至冬山河口、利澤簡與無尾港連續沙岸，後方為開闊平地與工業區，須監測太平洋湧浪與近岸側流。'
  },
  {
    id: 'suao-dongao',
    zone: 'yilan',
    zone_label: '宜蘭／東澳',
    name: '蘇澳／南方澳內埤—東澳灣（至東澳南溪）',
    short_name: '蘇澳／東澳南溪',
    county: '宜蘭縣',
    township: '蘇澳鎮',
    substrate: 'gravel',
    substrate_label: '陡坡礫石灘／深水港灣',
    slope_ratio: '1:25',
    mean_nearshore_depth_m: 2.3,
    tidal_range_m: 1.3,
    cwa_mapping: {
      forecast_county: '宜蘭縣',
      forecast_township: '蘇澳鎮',
      tide_station: '宜蘭縣蘇澳鎮',
      buoy_station: '蘇澳浮標',
      buoy_id: 'C6U01',
      obs_station: '蘇澳'
    },
    terrain_notes: '本次防務範圍東南終點（至東澳南溪口），涵蓋蘇澳商軍港、南方澳內埤礫石陡灘與東澳灣；反捲湧浪強且山路隘口狹窄易守難攻。'
  }
];

async function main() {
  console.log('Fetching MOI taiwan-atlas nation-10t.json...');
  const res = await fetch('https://cdn.jsdelivr.net/npm/taiwan-atlas/nation-10t.json');
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const topo = await res.json();
  const ring = decodeTopojsonMainRing(topo);
  console.log(`Decoded main Taiwan island ring: ${ring.length} vertices (clockwise).`);

  const boundaryIndices = BOUNDARIES.map(([lon, lat], i) => {
    const found = nearestIndex(ring, lon, lat);
    console.log(`  WP ${String(i).padStart(2, '0')} (${lon}, ${lat}) -> ring[${found.idx}] dist=${found.distKm.toFixed(2)}km`);
    return found.idx;
  });

  const features = [];
  const beaches = [];

  for (let i = 0; i < SEGMENT_DEFS.length; i += 1) {
    const def = SEGMENT_DEFS[i];
    const coords = extractClockwiseArc(ring, boundaryIndices[i], boundaryIndices[i + 1]);

    // Compute length, midpoint, and clockwise coastline bearing
    let totalKm = 0;
    const cumKm = [0];
    for (let k = 1; k < coords.length; k += 1) {
      totalKm += haversineKm(coords[k - 1], coords[k]);
      cumKm.push(totalKm);
    }

    const halfKm = totalKm / 2;
    let midPt = coords[Math.floor(coords.length / 2)];
    for (let k = 1; k < cumKm.length; k += 1) {
      if (cumKm[k] >= halfKm) {
        midPt = coords[k];
        break;
      }
    }

    const coastBearing = bearingDeg(coords[0], coords[coords.length - 1]);
    // Clockwise ring has land to the RIGHT => sea-to-land approach heading is bearing + 90 deg
    const approachHeading = (coastBearing + 90) % 360;

    features.push({
      type: 'Feature',
      properties: {
        id: def.id,
        order: i + 1,
        zone: def.zone,
        zone_label: def.zone_label,
        name: def.name,
        short_name: def.short_name,
        township: `${def.county}${def.township}`
      },
      geometry: {
        type: 'LineString',
        coordinates: coords
      }
    });

    beaches.push({
      id: def.id,
      order: i + 1,
      zone: def.zone,
      zone_label: def.zone_label,
      name: def.name,
      short_name: def.short_name,
      county: def.county,
      township: def.township,
      center: {
        lat: Number(midPt[1].toFixed(5)),
        lng: Number(midPt[0].toFixed(5))
      },
      length_km: Number(totalKm.toFixed(1)),
      coastline_bearing_deg: coastBearing,
      approach_heading_deg: approachHeading,
      substrate: def.substrate,
      substrate_label: def.substrate_label,
      slope_ratio: def.slope_ratio,
      mean_nearshore_depth_m: def.mean_nearshore_depth_m,
      tidal_range_m: def.tidal_range_m,
      cwa_mapping: def.cwa_mapping,
      terrain_notes: def.terrain_notes
    });

    console.log(
      `  Seg ${String(i + 1).padStart(2, '0')} [${def.id}]: ${coords.length} pts, ${totalKm.toFixed(1)} km, bearing=${coastBearing}°, approach=${approachHeading}°, center=(${midPt[1].toFixed(4)}, ${midPt[0].toFixed(4)})`
    );
  }

  const geojson = {
    type: 'FeatureCollection',
    name: 'north_taiwan_coastline_segments_yangang_to_dongao',
    source: 'MOI taiwan-atlas nation-10t (內政部國土測繪中心真實水際線)',
    features
  };

  const beachesJson = {
    metadata: {
      version: '2.0.0',
      updated_at: '2026-12-27',
      coverage: '西起新竹鹽港溪以北 (24.7565, 120.9060)，順時針繞行桃竹、林口八里、北海岸、基隆東北角，東至宜蘭東澳南溪口 (24.5130, 121.8420)',
      total_segments: beaches.length,
      zones: [
        { id: 'all', label: '全區 (21)' },
        { id: 'hsinchu', label: '新竹 (3)' },
        { id: 'taoyuan', label: '桃園 (7)' },
        { id: 'north_coast', label: '林口／北海岸 (5)' },
        { id: 'keelung_ne', label: '基隆／東北角 (2)' },
        { id: 'yilan', label: '宜蘭／東澳 (4)' }
      ],
      azimuth_note: 'coastline_bearing_deg 為順時針水際線方位角（0=北, 90=東）；approach_heading_deg 為由海向陸垂直搶灘航向（自動依 +90° 法向量計算）。'
    },
    beaches
  };

  await fs.writeFile(path.join(ROOT, 'data', 'beaches.geojson'), JSON.stringify(geojson, null, 2), 'utf8');
  await fs.writeFile(path.join(ROOT, 'data', 'beaches.json'), JSON.stringify(beachesJson, null, 2), 'utf8');
  console.log(`\nWrote ${beaches.length} segments to data/beaches.json & data/beaches.geojson!`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
