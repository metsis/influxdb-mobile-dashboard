import { useMemo } from 'react';
import type { Range } from '@dash/shared';
import { useHistory, useOverview } from '../api';
import { DataTable } from '../components/DataTable';
import { Segmented } from '../components/Segmented';
import { TimeSeriesChart, type ChartSeries } from '../components/TimeSeriesChart';
import { ago, fieldMeta, fmtWithUnit } from '../format';
import { useNow } from '../hooks';
import { RANGES } from '../ranges';

export function SensorDetail({ id, range, setRange }: { id: string; range: Range; setRange: (r: Range) => void }) {
  const { data, error, isPending, isPlaceholderData } = useHistory(id, range);
  const overview = useOverview();
  const snapshot = overview.data?.sensors.find((s) => s.id === id);
  const now = useNow();

  const charts = useMemo(
    () =>
      (data?.series ?? []).map((s) => ({
        field: s.key,
        meta: fieldMeta(s.key),
        series: [{ label: fieldMeta(s.key).label, values: s.values, colorVar: '--series-1' }] as ChartSeries[],
      })),
    [data],
  );

  return (
    <>
      <header className="topbar">
        <a href="#/" className="back" aria-label="Back to overview">
          ‹
        </a>
        <h1>{snapshot?.label ?? id}</h1>
        <span className="muted small">{snapshot && ago(snapshot.lastSeen, now)}</span>
      </header>
      <div className="filters">
        <Segmented options={RANGES} value={range} onChange={setRange} label={(r) => r} ariaLabel="Time range" />
      </div>
      {error && <p className="error">Couldn’t load history: {error.message}</p>}
      {isPending && <p className="muted pad">Loading…</p>}
      <div className={isPlaceholderData ? 'refetching' : ''}>
        {charts.map((c) => (
          <section className="card chart-card" key={c.field}>
            <div className="card-head">
              <h2>{c.meta.label}</h2>
              <span className="value">{fmtWithUnit(snapshot?.metrics[c.field]?.value, c.field)}</span>
            </div>
            <TimeSeriesChart t={data!.t} series={c.series} digits={c.meta.digits} unit={c.meta.unit} />
          </section>
        ))}
        {data && data.series.length === 0 && <p className="muted pad">No data in this range.</p>}
        {data && data.series.length > 0 && (
          <DataTable
            t={data.t}
            columns={data.series.map((s) => {
              const m = fieldMeta(s.key);
              return { label: `${m.short}${m.unit ? ` (${m.unit})` : ''}`, values: s.values, digits: m.digits };
            })}
          />
        )}
      </div>
    </>
  );
}
