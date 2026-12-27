# 臺海公開情報 × 桃園—新竹海岸兩棲登陸評估｜聯合戰情系統

本系統採**統一深色戰情室雙主視角**設計，整合宏觀臺海 OSINT 情報與微觀桃竹 8 段海岸兩棲精算：

- **視角 1｜全區 OSINT 研判 (`#osint`)**：二維獨立風險矩陣（環境窗口 × 軍事徵候）、48 小時多點作業安全上限同步開窗（北部 5 點含補齊的八里海岸＋恆春 3 點）、MapLibre 戰略衛星地圖與即時 NOAA `RCTP` / `RCKH` METAR/TAF、30 日臺海趨勢與滾動視窗防誤判偵測、0600 狀態機台帳（CSV/JSON 匯出）、軍事徵候預警追蹤，並支援手機直式 5 頁籤原生 App 介面（Widget 100% 滿寬排版）與白底 A4 簡報列印／PDF 匯出。
- **視角 2｜北臺 21 段兩棲精算 (`#amphibious`)**：西起**新竹鹽港溪以北 (`24.7565, 120.9060`)**，順時針繞行新竹香山／南寮／新豐、桃園永安／觀音／竹圍、林口海湖／八里臺北港、淡水三芝／白沙灣／金山翡翠灣、基隆瑞芳／貢寮福隆、宜蘭頭城外澳／壯圍蘭陽溪口／五結利澤簡，東至**宜蘭東澳南溪口 (`24.5130, 121.8420`)** 共 21 段真實 MOI 海岸線（5 大海岸分區快選、紅適宜／黃勉可／藍不宜軍用威脅配色、手機版與電腦版自適應排版）。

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
