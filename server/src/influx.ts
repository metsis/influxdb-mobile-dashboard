import { InfluxDB, type ParameterizedQuery } from '@influxdata/influxdb-client';
import type { MetaResponse, OverviewResponse, Range, SeriesResponse } from '@dash/shared';
import { createCache } from './cache.js';
import type { Config } from './config.js';
import {
  RANGES,
  RANGE_WINDOW,
  SPARK_RANGE,
  SPARK_WINDOW,
  extremeQuery,
  hourAgoQuery,
  latestQuery,
  windowedQuery,
  type QueryScope,
} from './queries.js';
import { alignSeries, buildOverview, labelFor, sensorList, toPoints, toSeriesData, type FluxRow, type Point } from './shape.js';

export function createDashboard(cfg: Config) {
  const influx = new InfluxDB({ url: cfg.INFLUX_URL, token: cfg.INFLUX_TOKEN, timeout: 15_000 });
  const queryApi = influx.getQueryApi(cfg.INFLUX_ORG);
  const cached = createCache(cfg.CACHE_TTL_SEC * 1000);
  const scope: QueryScope = {
    bucket: cfg.INFLUX_BUCKET,
    measurement: cfg.INFLUX_MEASUREMENT,
    tag: cfg.SENSOR_TAG,
    fields: cfg.FIELDS,
  };

  const points = async (q: ParameterizedQuery): Promise<Point[]> =>
    toPoints(await queryApi.collectRows<FluxRow>(q), cfg.SENSOR_TAG, cfg.FIELD_SCALE);

  const latest = () => cached('latest', () => points(latestQuery(scope, cfg.LATEST_LOOKBACK)));

  return {
    async health(): Promise<{ ok: boolean; influx: 'pass' | 'fail'; message?: string }> {
      try {
        const res = await fetch(new URL('/health', cfg.INFLUX_URL), { signal: AbortSignal.timeout(5000) });
        const body = (await res.json().catch(() => ({}))) as { status?: string; message?: string };
        const pass = res.ok && body.status === 'pass';
        return { ok: pass, influx: pass ? 'pass' : 'fail', message: body.message };
      } catch (e) {
        return { ok: false, influx: 'fail', message: (e as Error).message };
      }
    },

    async meta(): Promise<MetaResponse> {
      return {
        fields: cfg.FIELDS,
        sensors: sensorList((await latest()).map((p) => p.sensor), cfg.SENSOR_LABELS),
        ranges: [...RANGES],
        staleAfterMin: cfg.STALE_AFTER_MIN,
      };
    },

    overview(): Promise<OverviewResponse> {
      return cached('overview', async () => {
        const [lat, hourAgo, min, max, spark] = await Promise.all([
          latest(),
          points(hourAgoQuery(scope)),
          points(extremeQuery(scope, 'min', '24h')),
          points(extremeQuery(scope, 'max', '24h')),
          points(windowedQuery(scope, SPARK_RANGE, SPARK_WINDOW)),
        ]);
        const now = Math.floor(Date.now() / 1000);
        return {
          generatedAt: now,
          fields: cfg.FIELDS,
          sensors: buildOverview({
            latest: lat,
            hourAgo,
            min,
            max,
            spark,
            fields: cfg.FIELDS,
            labels: cfg.SENSOR_LABELS,
            staleAfterSec: cfg.STALE_AFTER_MIN * 60,
            now,
          }),
        };
      });
    },

    /** All fields of one sensor. */
    history(sensor: string, range: Range): Promise<SeriesResponse> {
      return cached(`history:${range}:${sensor}`, async () => {
        const pts = await points(windowedQuery(scope, range, RANGE_WINDOW[range], { sensor }));
        const { t, series } = alignSeries(pts, (p) => p.field);
        return { range, t, series: toSeriesData(series, cfg.FIELDS, (k) => k) };
      });
    },

    /** One field across all sensors. */
    compare(field: string, range: Range): Promise<SeriesResponse> {
      return cached(`compare:${range}:${field}`, async () => {
        const pts = await points(windowedQuery(scope, range, RANGE_WINDOW[range], { field }));
        const { t, series } = alignSeries(pts, (p) => p.sensor);
        const order = sensorList(series.keys(), cfg.SENSOR_LABELS).map((s) => s.id);
        return { range, t, series: toSeriesData(series, order, (k) => labelFor(k, cfg.SENSOR_LABELS)) };
      });
    },
  };
}

export type Dashboard = ReturnType<typeof createDashboard>;
