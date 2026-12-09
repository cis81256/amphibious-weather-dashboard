# 桃園—新竹海岸｜天氣對敵登陸影響評估戰情系統

涵蓋北起**桃園竹圍漁港 (`25.1175, 121.2425`)**、經老街溪出海口／許厝港溼地、草漯沙丘、觀音海岸、大潭藻礁、永安漁港／黃金海岸，南至**新竹新豐紅毛港 (`24.9100, 120.9660`)** 共 8 段海岸。

## 核心功能
- **獨立可讀取知識庫 (`data/`)**：共軍 5 大類別 10 型登陸載具能力規格（含吃水線高度）、8 段海岸地理與方位角資料、藍／黃／紅判斷規則。
- **每日 06:00 自動更新**：透過 GitHub Actions (`cron: '0 22 * * *'` UTC = 台灣 06:00) 連線中央氣象署 Open Data API，運算側風分量、潮位水深、各載具狀態與最佳登陸時段，並同步寫入 **Supabase** 與靜態快照。
- **深色戰情室 3D 介面**：上方為 MapLibre GL JS 3D 立體海岸地形圖（藍／黃／紅線段標示），下方為依載具類別彙整並可展開明細之評估總表。
- **一鍵另存高解析度圖片 (PNG)**：自動擷取 3D WebGL 畫面並與完整表格合成高解析度 PNG 下載。

## 本機開發與測試

```powershell
# 1. 執行評估引擎單元測試
node scripts/test_engine.mjs

# 2. 產出當日評估資料（未設定 CWA_API_KEY 時自動使用模擬推演資料）
node scripts/update_assessment.mjs

# 3. 啟動前端戰情室網頁
npm --prefix web run dev
```

## 雲端部署設定（GitHub Pages + Supabase）

1. **Supabase 設定**：
   - 於 Supabase 建立專案，進入 SQL Editor 執行 [001_initial_schema.sql](./supabase/migrations/001_initial_schema.sql)。
2. **GitHub Repository Secrets**（`Settings → Secrets and variables → Actions → Secrets`）：
   - `CWA_API_KEY`：中央氣象署開放資料平台授權碼 (`https://opendata.cwa.gov.tw/`)
   - `SUPABASE_URL`：Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY`：Supabase `service_role` key（僅供每日排程寫入）
3. **GitHub Repository Variables**（`Settings → Secrets and variables → Actions → Variables`）：
   - `VITE_SUPABASE_URL`：Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY`：Supabase `anon` public key（前端公開唯讀）
4. **啟用 GitHub Pages**：
   - `Settings → Pages → Build and deployment → Source` 選擇 **GitHub Actions**。
