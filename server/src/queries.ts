import { flux, fluxExpression, fluxString, type ParameterizedQuery } from '@influxdata/influxdb-client';
import type { Range } from '@dash/shared';

/** A validated Flux duration literal such as `24h`; rejects anything else so it can be inlined safely. */
export function dur(s: string): ParameterizedQuery {
  if (!/^\d+(ms|s|m|h|d|w|mo|y)$/.test(s)) throw new Error(`invalid duration: ${s}`);
  return fluxExpression(s);
}

export const RANGES = ['6h', '24h', '7d', '30d'] as const satisfies readonly Range[];

/** aggregateWindow size per range, aiming for ~150-200 points per series */
export const RANGE_WINDOW: Record<Range, string> = {
  '6h': '2m',
  '24h': '10m',
  '7d': '1h',
  '30d': '4h',
};

export const SPARK_RANGE = '24h';
export const SPARK_WINDOW = '15m';

export interface QueryScope {
  bucket: string;
  measurement: string;
  tag: string;
  fields: string[];
}

/**
 * `r._field == "a" or r._field == "b"`. Deliberately not `contains()`: InfluxDB 2.x can't push contains()
 * down to the storage engine, which turns a 0.4s query into a full scan (60s+ on a month of data).
 */
const fieldPredicate = (fields: string[]): ParameterizedQuery =>
  fluxExpression(`(${fields.map((f) => `r._field == ${fluxString(f)}`).join(' or ')})`);

const base = (s: QueryScope, start: string, stop?: string) => {
  const range = stop
    ? flux`range(start: -${dur(start)}, stop: -${dur(stop)})`
    : flux`range(start: -${dur(start)})`;
  return flux`from(bucket: ${s.bucket})
  |> ${range}
  |> filter(fn: (r) => r._measurement == ${s.measurement} and ${fieldPredicate(s.fields)})`;
};

/** Latest point of every series. Kept ungrouped so InfluxDB can push last() down to storage. */
export const latestQuery = (s: QueryScope, lookback: string): ParameterizedQuery =>
  flux`${base(s, lookback)}
  |> last()
  |> keep(columns: ["_time", "_value", "_field", ${s.tag}])`;

/** Last value in the 60–75 minutes ago window, used for the 1h delta. */
export const hourAgoQuery = (s: QueryScope): ParameterizedQuery =>
  flux`${base(s, '75m', '60m')}
  |> last()
  |> keep(columns: ["_time", "_value", "_field", ${s.tag}])`;

export const extremeQuery = (s: QueryScope, fn: 'min' | 'max', start: string): ParameterizedQuery => {
  const agg = fn === 'min' ? flux`min()` : flux`max()`;
  return flux`${base(s, start)}
  |> group(columns: [${s.tag}, "_field"])
  |> ${agg}
  |> keep(columns: ["_time", "_value", "_field", ${s.tag}])`;
};

/** Windowed means, grouped per sensor+field. Optional filters narrow to one sensor or one field. */
export const windowedQuery = (
  s: QueryScope,
  start: string,
  every: string,
  only: { sensor?: string; field?: string } = {},
): ParameterizedQuery => {
  const sensorFilter = only.sensor !== undefined ? flux`|> filter(fn: (r) => r[${s.tag}] == ${only.sensor})` : flux``;
  const fieldFilter = only.field !== undefined ? flux`|> filter(fn: (r) => r._field == ${only.field})` : flux``;
  return flux`${base(s, start)}
  ${sensorFilter}
  ${fieldFilter}
  |> group(columns: [${s.tag}, "_field"])
  |> aggregateWindow(every: ${dur(every)}, fn: mean, createEmpty: false)
  |> keep(columns: ["_time", "_value", "_field", ${s.tag}])`;
};
