// API contract shared by server and web. Types only: no runtime code, so no build step.
// All timestamps are unix seconds (the unit uPlot uses).

export type Range = '6h' | '24h' | '7d' | '30d';

export interface SensorInfo {
  id: string;
  label: string;
}

export interface MetaResponse {
  fields: string[];
  sensors: SensorInfo[];
  ranges: Range[];
  staleAfterMin: number;
}

export interface MetricSnapshot {
  value: number | null;
  time: number | null;
  min24h: number | null;
  max24h: number | null;
  /** current value minus the value ~1h ago */
  delta1h: number | null;
  spark: { t: number[]; v: (number | null)[] };
}

export interface SensorSnapshot extends SensorInfo {
  lastSeen: number | null;
  stale: boolean;
  metrics: Record<string, MetricSnapshot>;
}

export interface OverviewResponse {
  generatedAt: number;
  fields: string[];
  sensors: SensorSnapshot[];
}

export interface SeriesData {
  key: string;
  label: string;
  values: (number | null)[];
}

export interface SeriesResponse {
  range: Range;
  t: number[];
  series: SeriesData[];
}
