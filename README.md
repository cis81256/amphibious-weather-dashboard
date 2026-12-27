# 北臺公開情報 × 海岸兩棲登陸評估｜聯合戰情系統

本系統採**桌機／手機統一 5 大主分頁設計**，另獨立提供「**迅雷戰情｜每日情報圖卡產製系統（`cards.html`）**」，全數抓取國防部官網、中央氣象署及公開海氣象資料（零示範資料）：

- **分頁 1｜戰情總覽（首頁）**：近 7 日共軍動態統計（國防部每日 06:00 公告）、雙軸獨立風險矩陣（自然環境 × 軍事徵候）、共軍異常徵候預警表。
- **分頁 2｜防衛警戒時段**：北部 5 大要點（海湖海灘、八里海岸、觀音海岸、林口台地、桃園機場）48 小時作業安全上限防衛警戒分析、北部地區重點海灘與空(機)降登陸場衛星地圖與桃園機場即時官方航空氣象（`RCTP` METAR/TAF）。
- **分頁 3｜共軍動態紀錄**：近 30 日共軍動態趨勢圖（平時常態區間＋異常警戒線）與國防部每日 06:00 原始公告紀錄（支援搜尋與 CSV/JSON 匯出）。
- **分頁 4｜北臺 21 段精算**：西起**新竹鹽港溪以北**，順時針繞行桃園、林口八里、北海岸、基隆東北角至**宜蘭東澳南溪口**共 21 段真實水際線 × 10 型共軍登陸載具精算（紅適宜／黃勉可／藍不宜配色）。
- **分頁 5｜兵力與判讀說明**：共軍東部戰區公開兵力概況、國軍防衛研判五大檢核重點、作業安全上限與統計判讀說明。
- **獨立頁面｜每日情報圖卡產製系統（`cards.html`）**：獨立於主戰情系統外之專屬頁面，採統一 `1080px`「迅雷戰情風格（深海戰情室視覺語彙）」，每日自動產製「新竹湖口一日氣象戰情圖卡」、「國際軍事新聞圖卡」與「共情敵情研析圖卡」，支援一鍵匯出 `2x` 超高清 PNG。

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
   - `GEMINI_API_KEY`（選用）：Gemini API 金鑰，設定後每日 06:03 排程自動透過 `gemini-helium` 撰寫繁體中文軍事新聞摘要與情報研析；未設定時自動降級為免費 RSS 規則整理。
3. **GitHub Repository Variables**（`Settings → Secrets and variables → Actions → Variables`）：
   - `VITE_SUPABASE_URL`：Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY`：Supabase `anon` public key（前端公開唯讀）
4. **啟用 GitHub Pages**：
   - `Settings → Pages → Build and deployment → Source` 選擇 **GitHub Actions**。
