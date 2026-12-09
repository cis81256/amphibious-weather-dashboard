-- ============================================================================
-- 天氣對敵登陸影響評估系統 — Supabase (PostgreSQL) 初始資料表結構
-- 適用架構：GitHub Actions (每日 06:00 寫入) + GitHub Pages (前端公開唯讀)
-- 安全性：所有資料表啟用 RLS，僅開放 anon / authenticated 讀取 (SELECT)
-- ============================================================================

-- 1. 載具類別表
CREATE TABLE IF NOT EXISTS public.vehicle_categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_en TEXT NOT NULL,
  short_name TEXT NOT NULL,
  icon TEXT NOT NULL,
  description TEXT,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. 共軍登陸載具能力資料庫
CREATE TABLE IF NOT EXISTS public.vehicles (
  id TEXT PRIMARY KEY,
  category_id TEXT NOT NULL REFERENCES public.vehicle_categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  alias TEXT,
  icon TEXT NOT NULL,
  draft_m NUMERIC(4,2) NOT NULL DEFAULT 0.00,
  draft_display TEXT NOT NULL,
  min_beaching_depth_m NUMERIC(4,2) NOT NULL DEFAULT 0.00,
  max_speed_knots NUMERIC(5,2),
  capacity TEXT,
  tide_sensitivity TEXT NOT NULL CHECK (tide_sensitivity IN ('none', 'low', 'medium', 'high')),
  allowed_substrates JSONB NOT NULL DEFAULT '[]'::jsonb,
  caution_substrates JSONB NOT NULL DEFAULT '[]'::jsonb,
  blocked_substrates JSONB NOT NULL DEFAULT '[]'::jsonb,
  thresholds JSONB NOT NULL,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vehicles_category_id ON public.vehicles(category_id);

-- 3. 海岸區段地理資料庫（竹圍漁港 → 新豐紅毛港）
CREATE TABLE IF NOT EXISTS public.beaches (
  id TEXT PRIMARY KEY,
  sort_order SMALLINT NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  county TEXT NOT NULL,
  township TEXT NOT NULL,
  center_lat DOUBLE PRECISION NOT NULL,
  center_lng DOUBLE PRECISION NOT NULL,
  length_km NUMERIC(5,2),
  coastline_bearing_deg SMALLINT NOT NULL,
  approach_heading_deg SMALLINT NOT NULL,
  substrate TEXT NOT NULL,
  substrate_label TEXT NOT NULL,
  slope_ratio TEXT,
  mean_nearshore_depth_m NUMERIC(4,2) NOT NULL,
  tidal_range_m NUMERIC(4,2) NOT NULL,
  cwa_mapping JSONB NOT NULL,
  geometry_geojson JSONB NOT NULL,
  terrain_notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_beaches_sort_order ON public.beaches(sort_order);

-- 4. 每日 06:00 評估批次主表（記錄每日更新狀態與來源）
CREATE TABLE IF NOT EXISTS public.daily_runs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  assessment_date DATE NOT NULL UNIQUE,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  data_source TEXT NOT NULL DEFAULT 'cwa_opendata', -- 'cwa_opendata' | 'mock_simulation'
  status TEXT NOT NULL CHECK (status IN ('success', 'partial', 'fallback', 'error')),
  overall_summary TEXT,
  raw_meta JSONB DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_daily_runs_date_desc ON public.daily_runs(assessment_date DESC);

-- 5. 每日各海灘區段綜合評估結果表
CREATE TABLE IF NOT EXISTS public.daily_beach_assessments (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  run_id BIGINT NOT NULL REFERENCES public.daily_runs(id) ON DELETE CASCADE,
  assessment_date DATE NOT NULL,
  beach_id TEXT NOT NULL REFERENCES public.beaches(id) ON DELETE RESTRICT,

  -- 氣象與海象指標
  weather_code TEXT NOT NULL,
  weather_label TEXT NOT NULL,
  visibility_km NUMERIC(5,2),
  rainfall_mm_hr NUMERIC(6,2) DEFAULT 0,
  has_lightning BOOLEAN NOT NULL DEFAULT false,
  avg_wind_speed_ms NUMERIC(5,2) NOT NULL,
  gust_wind_speed_ms NUMERIC(5,2),
  wind_dir_deg SMALLINT NOT NULL,
  wind_dir_label TEXT NOT NULL,
  crosswind_ms NUMERIC(5,2) NOT NULL,
  crosswind_impact TEXT NOT NULL CHECK (crosswind_impact IN ('none', 'moderate', 'severe')),
  wave_height_m NUMERIC(4,2) NOT NULL,
  sea_state_label TEXT,

  -- 潮汐與潮位
  tide_summary TEXT NOT NULL,         -- 例如 "滿潮 09:40 / 22:10・乾潮 03:20 / 15:50"
  tide_level_range_m TEXT NOT NULL,   -- 例如 "-1.6m ~ +2.1m"
  current_tide_m NUMERIC(4,2),
  tide_schedule JSONB NOT NULL DEFAULT '[]'::jsonb,

  -- 評估結果（藍 / 黃 / 紅）
  overall_status TEXT NOT NULL CHECK (overall_status IN ('blue', 'yellow', 'red')),
  best_landing_window TEXT NOT NULL,
  tactical_summary TEXT NOT NULL,

  -- 依類別彙整＋個別載具詳細評估明細（供前端直接展開顯示）
  category_assessments JSONB NOT NULL,
  hourly_slots JSONB NOT NULL DEFAULT '[]'::jsonb,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_daily_beach_date UNIQUE (assessment_date, beach_id)
);

CREATE INDEX IF NOT EXISTS idx_dba_date_beach ON public.daily_beach_assessments(assessment_date DESC, beach_id);
CREATE INDEX IF NOT EXISTS idx_dba_run_id ON public.daily_beach_assessments(run_id);

-- ============================================================================
-- Row-Level Security (RLS) 設定：公開唯讀，寫入僅限排程 service_role
-- ============================================================================
ALTER TABLE public.vehicle_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.beaches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_beach_assessments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read vehicle_categories"
  ON public.vehicle_categories FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read vehicles"
  ON public.vehicles FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read beaches"
  ON public.beaches FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read daily_runs"
  ON public.daily_runs FOR SELECT TO anon, authenticated USING (true);

CREATE POLICY "Public read daily_beach_assessments"
  ON public.daily_beach_assessments FOR SELECT TO anon, authenticated USING (true);

-- ============================================================================
-- 角色資料表權限授權（相容 Supabase 新版預設權限設定）
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated;
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO service_role;

