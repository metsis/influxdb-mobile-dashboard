import { describe, expect, it } from 'vitest';
import { alignSeries, buildOverview, toPoints, type FluxRow } from '../src/shape.js';

const T0 = '2026-12-05T10:00:00Z';
const s = (iso: string) => Date.parse(iso) / 1000;
const row = (location: string, _field: string, _time: string, _value: number | null): FluxRow => ({ location, _field, _time, _value });

describe('toPoints', () => {
  it('converts time to seconds, applies scale and skips rows without the tag', () => {
    const pts = toPoints([row('a', 'pressure', T0, 101325), { _time: T0, _field: 'x', _value: 1 }], 'location', { pressure: 0.01 });
    expect(pts).toEqual([{ sensor: 'a', field: 'pressure', t: s(T0), v: 1013.25 }]);
  });
});

describe('alignSeries', () => {
  it('builds a shared sorted axis with nulls for gaps', () => {
    const pts = toPoints(
      [row('a', 'temperature', '2026-12-05T10:10:00Z', 21), row('a', 'temperature', T0, 20), row('b', 'temperature', '2026-12-05T10:10:00Z', 18)],
      'location',
    );
    const { t, series } = alignSeries(pts, (p) => p.sensor);
    expect(t).toEqual([s(T0), s('2026-12-05T10:10:00Z')]);
    expect(series.get('a')).toEqual([20, 21]);
    expect(series.get('b')).toEqual([null, 18]);
  });
});

describe('buildOverview', () => {
  const now = s('2026-12-05T11:00:00Z');
  const base = {
    fields: ['temperature', 'humidity'],
    labels: { bed: 'Bedroom' },
    staleAfterSec: 15 * 60,
    now,
  };

  it('combines latest, min/max, delta and spark per sensor, sorted by label', () => {
    const out = buildOverview({
      ...base,
      latest: toPoints(
        [
          row('bed', 'temperature', '2026-12-05T10:58:00Z', 21.5),
          row('bed', 'humidity', '2026-12-05T10:58:00Z', 40),
          row('attic', 'temperature', '2026-12-05T09:00:00Z', 10),
        ],
        'location',
      ),
      hourAgo: toPoints([row('bed', 'temperature', '2026-12-05T09:55:00Z', 20.5)], 'location'),
      // two series for the same sensor+field: min picks the smaller one
      min: toPoints([row('bed', 'temperature', T0, 19), row('bed', 'temperature', T0, 18.5)], 'location'),
      max: toPoints([row('bed', 'temperature', T0, 22)], 'location'),
      spark: toPoints([row('bed', 'temperature', '2026-12-05T10:15:00Z', 21), row('bed', 'temperature', T0, 20)], 'location'),
    });

    expect(out.map((x) => x.label)).toEqual(['attic', 'Bedroom']);
    const [attic, bed] = out;
    expect(attic!.stale).toBe(true);
    expect(bed!.stale).toBe(false);
    expect(bed!.lastSeen).toBe(s('2026-12-05T10:58:00Z'));
    expect(bed!.metrics.temperature).toEqual({
      value: 21.5,
      time: s('2026-12-05T10:58:00Z'),
      min24h: 18.5,
      max24h: 22,
      delta1h: 1,
      spark: { t: [s(T0), s('2026-12-05T10:15:00Z')], v: [20, 21] },
    });
    expect(bed!.metrics.humidity!.delta1h).toBeNull();
  });
});
