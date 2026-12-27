export type WindowStatus = 'go' | 'marginal' | 'no_go';
export type EnvAxisLevel = 'unfavorable' | 'marginal' | 'favorable';
export type IWAxisLevel = 'normal' | 'watch' | 'elevated' | 'high';
export type VerificationStatus = 'official_verified' | 'media_corroborated' | 'pending_link' | 'demo_seed';

export interface SlotMetrics {
  temp_c: number;
  precip_mm: number;
  wind_ms: number;
  gust_ms: number;
  wind_dir_deg: number;
  visibility_m: number;
  low_cloud_pct: number;
  weather_label: string;
  wave_height_m: number | null;
  wave_period_s: number | null;
  swell_height_m: number | null;
  tide_msl_m: number | null;
  tide_rel: number | null;
}

export interface TimeSlot {
  time_iso: string;
  label: string;
  hour: number;
  is_night: boolean;
  status: WindowStatus;
  status_label: string;
  index: number;
  veto_triggered: boolean;
  veto_reasons: string[];
  marginal_reasons: string[];
  metrics: SlotMetrics;
}

export interface TideExtreme {
  type: string;
  time: string;
  height_m: number;
}

export interface AviationStation {
  icao: string;
  source: string;
  source_tier: string;
  fetched_at: string;
  metar: {
    raw: string;
    report_time: string;
    temp_c: number | null;
    dewp_c: number | null;
    wdir: number | string | null;
    wspd_kt: number | null;
    wgst_kt: number | null;
    visib: number | string | null;
    flt_cat: string | null;
    clouds: Array<{ cover: string; base: number | null }>;
  } | null;
  taf: {
    raw: string;
    issue_time: string;
    valid_from: number | null;
    valid_to: number | null;
  } | null;
}

export interface OsintSite {
  id: string;
  name: string;
  region: 'north' | 'hengchun';
  region_label: string;
  op_type: 'amphibious' | 'airborne';
  op_label: string;
  lat: number;
  lon: number;
  icao: string;
  linked_beach_id: string | null;
  linked_beach_label: string | null;
  terrain_note: string;
  gates: Record<string, number>;
  current: TimeSlot;
  best_24h_slot: {
    label: string;
    status: WindowStatus;
    status_label: string;
    index: number;
  };
  summary_24h: {
    go_slots: number;
    marginal_slots: number;
    no_go_slots: number;
    veto_slots: number;
  };
  tide_extremes: TideExtreme[];
  aviation: AviationStation | null;
  slots: TimeSlot[];
  provenance: {
    weather_source: string;
    marine_source: string | null;
    aviation_source: string;
  };
}

export interface SyncWindowSlot {
  slot_index: number;
  label: string;
  sites: string[];
  count: number;
}

export interface LedgerEntry {
  date: string;
  interval: string;
  aircraft: number;
  ships: number;
  official_vessels: number;
  adiz_text: string;
  event_tag: string | null;
  notes: string;
  verification_status: VerificationStatus;
  source_label: string;
  source_url: string;
  is_aircraft_anomaly: boolean;
  is_ship_anomaly: boolean;
}

export interface IQRStats {
  median: number;
  q1: number;
  q3: number;
  iqr: number;
  upper_fence: number;
}

export interface WindowAggregate {
  days: number;
  aircraft_sum: number;
  aircraft_avg: number;
  ships_sum: number;
  ships_avg: number;
  official_vessels_sum: number;
  official_vessels_avg: number;
  zero_aircraft_days: number;
  max_single_day_aircraft: number;
}

export interface IWIndicator {
  id: string;
  code: string;
  category: string;
  title: string;
  trigger_rule: string;
  status: 'normal' | 'watch' | 'triggered';
  status_label: string;
  latest_observation: string;
  evidence_ref: string;
  data_tier: string;
}

export interface OsintSnapshot {
  schema_version: string;
  generated_at: string;
  sync_cutoff_label: string;
  cwa_status: {
    configured: boolean;
    active: boolean;
    note: string;
  };
  provenance_summary: {
    weather_and_marine: { status: string; tier: string; label: string };
    aviation_metar_taf: { status: string; tier: string; label: string };
    strait_ledger: { status: string; tier: string; label: string };
  };
  risk_matrix: {
    env_axis: {
      level: EnvAxisLevel;
      label: string;
      go_slots_24h: number;
      no_go_slots_24h: number;
      total_slots_24h: number;
      north_go_slots_24h: number;
      hengchun_go_slots_24h: number;
    };
    iw_axis: {
      level: IWAxisLevel;
      label: string;
      triggered_count: number;
      watch_count: number;
      recent_7d_anomalies: number;
    };
    executive_summary: string;
  };
  synchronized_windows: {
    north_sync_go: SyncWindowSlot[];
    hengchun_sync_go: SyncWindowSlot[];
    all_slot_labels: string[];
  };
  sites: OsintSite[];
  aviation_stations: Record<string, AviationStation>;
  ledger: {
    latest_date: string;
    latest_interval: string;
    current_7d: WindowAggregate;
    prior_7d: WindowAggregate;
    baseline_30d: {
      aircraft: IQRStats;
      ships: IQRStats;
      official_vessels: IQRStats;
    };
    rolling_window_alert: {
      triggered: boolean;
      drop_pct: number;
      current_7d_sum: number;
      prior_7d_sum: number;
      rolled_out_peak_date: string;
      rolled_out_peak_value: number;
      rolled_out_peak_tag: string;
      message: string;
    } | null;
    recent_7d_anomaly_count: number;
    has_demo_seed_rows: boolean;
    demo_seed_count: number;
    entries: LedgerEntry[];
  };
  iw_indicators: IWIndicator[];
  red_team: {
    disclaimer: string;
    orbat: Array<{
      unit: string;
      role: string;
      public_scale: string;
      source: string;
      tier: string;
    }>;
    defensive_checklist: Array<{
      dimension: string;
      status: string;
      summary: string;
    }>;
  };
}
