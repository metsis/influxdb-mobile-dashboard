// Pure functions that turn Flux rows into API responses. No I/O here, so they're easy to test.
import type { MetricSnapshot, SensorInfo, SensorSnapshot, SeriesData } from '@dash/shared';

export interface FluxRow {
  _time: string;
  _value: number | string | null;
  _field: string;
  [tag: string]: unknown;
}

export interface Point {
  sensor: string;
  field: string;
  t: number; // unix seconds
  v: number | null;
}

export function toPoints(rows: FluxRow[], tag: string, scale: Record<string, number> = {}): Point[] {
  const out: Point[] = [];
  for (const r of rows) {
    const sensor = r[tag];
    if (typeof sensor !== 'string' || !r._time) continue;
    const raw = typeof r._value === 'string' ? Number(r._value) : r._value;
    const v = raw === null || raw === undefined || !Number.isFinite(raw) ? null : raw * (scale[r._field] ?? 1);
    out.push({ sensor, field: r._field, t: Math.floor(Date.parse(r._time) / 1000), v });
  }
  return out;
}

const key = (sensor: string, field: string) => `${sensor}\u0000${field}`;

/** One point per sensor+field. If several series map to one key, `prefer` decides which point wins. */
export function reduceBySensorField(points: Point[], prefer: (a: Point, b: Point) => boolean): Map<string, Point> {
  const m = new Map<string, Point>();
  for (const p of points) {
    const k = key(p.sensor, p.field);
    const cur = m.get(k);
    if (!cur || prefer(p, cur)) m.set(k, p);
  }
  return m;
}

export const newest = (a: Point, b: Point) => a.t > b.t;
export const smaller = (a: Point, b: Point) => a.v !== null && (b.v === null || a.v < b.v);
export const larger = (a: Point, b: Point) => a.v !== null && (b.v === null || a.v > b.v);

/**
 * Align many series onto one shared, sorted time axis (the shape uPlot expects).
 * Series with no matching timestamp get null at that index.
 */
export function alignSeries(points: Point[], seriesKey: (p: Point) => string): { t: number[]; series: Map<string, (number | null)[]> } {
  const times = [...new Set(points.map((p) => p.t))].sort((a, b) => a - b);
  const index = new Map(times.map((t, i) => [t, i]));
  const series = new Map<string, (number | null)[]>();
  for (const p of points) {
    const k = seriesKey(p);
    let arr = series.get(k);
    if (!arr) {
      arr = new Array<number | null>(times.length).fill(null);
      series.set(k, arr);
    }
    arr[index.get(p.t)!] = p.v;
  }
  return { t: times, series };
}

export function labelFor(id: string, labels: Record<string, string>): string {
  return labels[id] ?? id;
}

export function sensorList(ids: Iterable<string>, labels: Record<string, string>): SensorInfo[] {
  return [...new Set(ids)]
    .map((id) => ({ id, label: labelFor(id, labels) }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function toSeriesData(
  series: Map<string, (number | null)[]>,
  order: string[],
  label: (k: string) => string,
): SeriesData[] {
  return order.filter((k) => series.has(k)).map((k) => ({ key: k, label: label(k), values: series.get(k)! }));
}

export interface OverviewInput {
  latest: Point[];
  hourAgo: Point[];
  min: Point[];
  max: Point[];
  spark: Point[];
  fields: string[];
  labels: Record<string, string>;
  staleAfterSec: number;
  now: number; // unix seconds
}

export function buildOverview(i: OverviewInput): SensorSnapshot[] {
  const latest = reduceBySensorField(i.latest, newest);
  const hourAgo = reduceBySensorField(i.hourAgo, newest);
  const min = reduceBySensorField(i.min, smaller);
  const max = reduceBySensorField(i.max, larger);

  const sparkBy = new Map<string, Point[]>();
  for (const p of i.spark) {
    const k = key(p.sensor, p.field);
    (sparkBy.get(k) ?? sparkBy.set(k, []).get(k)!).push(p);
  }

  return sensorList(
    i.latest.map((p) => p.sensor),
    i.labels,
  ).map(({ id, label }) => {
    const metrics: Record<string, MetricSnapshot> = {};
    let lastSeen: number | null = null;
    for (const field of i.fields) {
      const k = key(id, field);
      const cur = latest.get(k);
      if (!cur) continue;
      const ago = hourAgo.get(k);
      const sp = (sparkBy.get(k) ?? []).sort((a, b) => a.t - b.t);
      lastSeen = Math.max(lastSeen ?? 0, cur.t);
      metrics[field] = {
        value: cur.v,
        time: cur.t,
        min24h: min.get(k)?.v ?? null,
        max24h: max.get(k)?.v ?? null,
        delta1h: cur.v !== null && ago?.v != null ? cur.v - ago.v : null,
        spark: { t: sp.map((p) => p.t), v: sp.map((p) => p.v) },
      };
    }
    return { id, label, lastSeen, stale: lastSeen === null || i.now - lastSeen > i.staleAfterSec, metrics };
  });
}
