export type StatusLevel = 'blue' | 'yellow' | 'red';
export type CrosswindImpact = 'none' | 'moderate' | 'severe';
export type VehicleFilter = 'all' | 'lcac' | 'aav' | 'lcu' | 'lst' | 'lpd_lhd' | 'logistics_barge';
export type TimeRangeMode = 'today' | '7d';
export type ViewMode = 'interactive' | 'table';

export interface WhatIfConfig {
  enabled: boolean;
  windSpeedMs: number;
  waveHeightM: number;
  windDirDeg: number;
  hasLightning: boolean;
}

export interface VehicleAssessment {
  vehicle_id: string;
  category_id: string;
  name: string;
  alias?: string;
  icon: string;
  draft_m: number;
  draft_display: string;
  min_beaching_depth_m: number;
  status: StatusLevel;
  reasons: string[];
}

export interface CategoryAssessment {
  category_id: string;
  category_name: string;
  short_name: string;
  name_en: string;
  icon: string;
  status: StatusLevel;
  counts: {
    total: number;
    blue: number;
    yellow: number;
    red: number;
  };
  vehicles: VehicleAssessment[];
}

export interface HourlySlot {
  time_label: string;
  start_hour: number;
  end_hour: number;
  tide_height_m: number;
  tide_delta_m?: number;
  wave_height_m: number;
  avg_wind_speed_ms: number;
  crosswind_ms: number;
  overall_status: StatusLevel;
  blue_vehicles: number;
  yellow_vehicles: number;
  score: number;
}

export interface TideEvent {
  type: 'high' | 'low';
  time: string;
  height_m: number;
}

export type CoastZoneFilter = 'all' | 'hsinchu' | 'taoyuan' | 'north_coast' | 'keelung_ne' | 'yilan';

export interface BeachAssessment {
  beach_id: string;
  order: number;
  zone?: Exclude<CoastZoneFilter, 'all'>;
  zone_label?: string;
  beach_name: string;
  short_name: string;
  county: string;
  township: string;
  substrate: string;
  substrate_label: string;
  center: { lat: number; lng: number };
  weather_code: string;
  weather_label: string;
  visibility_km: number;
  rainfall_mm_hr: number;
  has_lightning: boolean;
  avg_wind_speed_ms: number;
  gust_wind_speed_ms: number;
  beaufort_scale: number;
  wind_dir_deg: number;
  wind_dir_label: string;
  crosswind_ms: number;
  crosswind_impact: CrosswindImpact;
  wave_height_m: number;
  sea_state_label: string;
  tide_summary: string;
  tide_level_range_m: string;
  current_tide_m: number;
  tide_schedule: TideEvent[];
  overall_status: StatusLevel;
  best_landing_window: string;
  tactical_summary: string;
  category_assessments: CategoryAssessment[];
  hourly_slots: HourlySlot[];
}

export interface ForecastDay {
  date: string;
  day_offset: number;
  weekday: string;
  label: string;
  summary_counts: {
    blue: number;
    yellow: number;
    red: number;
  };
  overall_summary: string;
  beaches: BeachAssessment[];
}

export interface VehicleSpec {
  id: string;
  category_id: string;
  name: string;
  alias?: string;
  icon: string;
  draft_m: number;
  draft_display: string;
  min_beaching_depth_m: number;
  tide_sensitivity: string;
  allowed_substrates?: string[];
  caution_substrates?: string[];
  blocked_substrates?: string[];
  thresholds: {
    wind_speed_ms: { blue_max: number; yellow_max: number };
    wave_height_m: { blue_max: number; yellow_max: number };
    crosswind_ms: { blue_max: number; yellow_max: number };
    visibility_km: { blue_min: number; yellow_min: number };
    rainfall_mm_hr: { blue_max: number; yellow_max: number };
    lightning_effect?: StatusLevel;
  };
}

export interface BeachMeta {
  id: string;
  zone?: Exclude<CoastZoneFilter, 'all'>;
  zone_label?: string;
  approach_heading_deg: number;
  mean_nearshore_depth_m: number;
  slope_ratio?: string;
  substrate: string;
  substrate_label: string;
}

export interface DailySnapshot {
  assessment_date: string;
  generated_at: string;
  generated_display: string;
  schedule_label: string;
  data_source: string;
  status: string;
  note: string;
  overall_summary: string;
  summary_counts: {
    blue: number;
    yellow: number;
    red: number;
  };
  categories: Array<{
    id: string;
    name: string;
    name_en: string;
    short_name: string;
    icon: string;
    description: string;
  }>;
  vehicles_catalog?: VehicleSpec[];
  beaches_meta?: BeachMeta[];
  beaches: BeachAssessment[];
  forecast_days?: ForecastDay[];
  geojson: GeoJSON.FeatureCollection;
}
