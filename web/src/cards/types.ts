export type CardTheme = 'light' | 'tactical';
export type CardKind = 'weather' | 'intl_news' | 'pla_analysis';

export interface HeatDangerInfo {
  index: number;
  level: 'safe' | 'watch' | 'caution' | 'danger';
  label: string;
}

export interface GuanyinSunTide {
  sunrise: string;
  sunrise_window: string;
  high_tides: string[];
  high_tide_windows: string[];
  overlap_text: string;
}

export interface TrendDayPoint {
  date: string;
  label: string;
  weekday: string;
  temp_min: number;
  temp_max: number;
  rain_prob: number;
  rain_mm: number;
  weather_label: string;
}

export interface HukouWeatherCardData {
  location: string;
  date_label: string;
  roc_date: string;
  condition: string;
  temp_min: number;
  temp_max: number;
  apparent_min: number;
  apparent_max: number;
  wind_text: string;
  wind_ms: number;
  rain_prob_pct: number;
  humidity_pct: number;
  heat_danger: HeatDangerInfo;
  guanyin_sun_tide: GuanyinSunTide;
  trend_6d: TrendDayPoint[];
  analysis_points: string[];
  headline_tip: string;
  source_note: string;
}

export interface NewsItem {
  title: string;
  body: string;
  source: string;
  url?: string;
}

export interface MndRecentRow {
  date: string;
  interval: string;
  aircraft: number;
  ships: number;
  official_vessels: number;
  tag: string;
}

export interface RegionalAnalysisItem {
  region: string;
  text: string;
}

export interface IntlNewsCardData {
  roc_date_with_day: string;
  date_range_label: string;
  intl_items: NewsItem[];
  indopac_items: NewsItem[];
  strait_items: NewsItem[];
  mnd_recent_3d: MndRecentRow[];
  analysis: RegionalAnalysisItem[];
  judgment: string;
  sources_note: string;
}

export interface NotablePatrolRow {
  date: string;
  aircraft: number;
  ships: number;
  official_vessels: number;
  tag: string;
  adiz_short: string;
}

export interface PlaAnalysisCardData {
  roc_date: string;
  topic_title: string;
  topic_subtitle: string;
  latest_mnd: {
    date: string;
    interval: string;
    aircraft: number;
    ships: number;
    official_vessels: number;
    adiz_text: string;
    event_tag?: string | null;
  } | null;
  cur7: {
    aircraft_sum: number;
    ships_sum: number;
    ships_avg: number;
    official_vessels_sum: number;
  };
  air_upper_fence: number;
  notable_table: NotablePatrolRow[];
  public_news: NewsItem[];
  facts: string[];
  analysis: string[];
  sources_list: string[];
}

export interface CandidateNewsItem {
  title: string;
  summary: string;
  source: string;
  date_iso: string;
  date_short: string;
  url: string;
  lang?: string;
}

export interface DailyCardsSnapshot {
  schema_version: string;
  generated_at: string;
  display_time: string;
  roc_date: string;
  roc_date_with_day: string;
  month_day_label: string;
  ai_mode: string;
  default_footer: string;
  hukou_weather: HukouWeatherCardData;
  intl_news: IntlNewsCardData;
  pla_analysis: PlaAnalysisCardData;
  candidate_pools: {
    intl: CandidateNewsItem[];
    indopac: CandidateNewsItem[];
    strait: CandidateNewsItem[];
    pla_cn: CandidateNewsItem[];
  };
}
