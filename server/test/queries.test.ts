import { describe, expect, it } from 'vitest';
import { dur, extremeQuery, latestQuery, windowedQuery, type QueryScope } from '../src/queries.js';

const scope: QueryScope = { bucket: 'home', measurement: 'sensors', tag: 'location', fields: ['temperature', 'humidity'] };

describe('flux builders', () => {
  it('builds the latest query with escaped parameters', () => {
    expect(latestQuery(scope, '30d').toString()).toBe(
      `from(bucket: "home")
  |> range(start: -30d)
  |> filter(fn: (r) => r._measurement == "sensors" and (r._field == "temperature" or r._field == "humidity"))
  |> last()
  |> keep(columns: ["_time", "_value", "_field", "location"])`,
    );
  });

  it('narrows windowed queries by sensor and escapes hostile input', () => {
    const q = windowedQuery(scope, '24h', '10m', { sensor: 'x") |> drop(' }).toString();
    expect(q).toContain('r["location"] == "x\\") |> drop("');
    expect(q).toContain('aggregateWindow(every: 10m, fn: mean, createEmpty: false)');
    expect(q).toContain('group(columns: ["location", "_field"])');
  });

  it('escapes field names in the field predicate', () => {
    const q = latestQuery({ ...scope, fields: ['a"b'] }, '1h').toString();
    expect(q).toContain('(r._field == "a\\"b")');
  });

  it('builds min/max', () => {
    expect(extremeQuery(scope, 'max', '24h').toString()).toContain('|> max()');
  });

  it('rejects non-duration strings', () => {
    expect(() => dur('1h) |> drop()')).toThrow();
    expect(dur('15m').toString()).toBe('15m');
  });
});
