import { useMemo } from 'react';
import type { Range } from '@dash/shared';
import { useCompare, useMeta } from '../api';
import { DataTable } from '../components/DataTable';
import { Segmented } from '../components/Segmented';
import { TimeSeriesChart, type ChartSeries } from '../components/TimeSeriesChart';
import { fieldMeta } from '../format';
import { RANGES } from '../ranges';

const SLOTS = 8;

interface Props {
  field: string;
  setField: (f: string) => void;
  range: Range;
  setRange: (r: Range) => void;
}

export function Compare({ field, setField, range, setRange }: Props) {
  const meta = useMeta();
  const fields = meta.data?.fields ?? [];
  const active = fields.includes(field) ? field : (fields[0] ?? '');
  const { data, error, isPending, isPlaceholderData } = useCompare(active, range);
  const fm = fieldMeta(active);

  // Color follows the sensor (its position in the stable, label-sorted sensor list), not its rank in this response.
  const series = useMemo<ChartSeries[]>(() => {
    const order = meta.data?.sensors.map((s) => s.id) ?? [];
    return (data?.series ?? []).map((s) => {
      const i = order.indexOf(s.key);
      return { label: s.label, values: s.values, colorVar: i >= 0 && i < SLOTS ? `--series-${i + 1}` : '--text-secondary' };
    });
  }, [data, meta.data]);

  return (
    <>
      <header className="topbar">
        <h1>Compare rooms</h1>
      </header>
      <div className="filters">
        {fields.length > 0 && (
          <Segmented options={fields} value={active} onChange={setField} label={(f) => fieldMeta(f).short} ariaLabel="Metric" />
        )}
        <Segmented options={RANGES} value={range} onChange={setRange} label={(r) => r} ariaLabel="Time range" />
      </div>
      {(error ?? meta.error) && <p className="error">Couldn’t load data: {(error ?? meta.error)!.message}</p>}
      {isPending && active && <p className="muted pad">Loading…</p>}
      {data && (
        <div className={isPlaceholderData ? 'refetching' : ''}>
          <section className="card chart-card">
            <div className="card-head">
              <h2>
                {fm.label}
                {fm.unit && <span className="muted"> ({fm.unit})</span>}
              </h2>
            </div>
            {series.length > 0 ? (
              <TimeSeriesChart t={data.t} series={series} digits={fm.digits} unit={fm.unit} height={260} />
            ) : (
              <p className="muted">No data in this range.</p>
            )}
            <p className="muted small hint">Tap a room in the legend to hide or show it.</p>
          </section>
          {series.length > 0 && <DataTable t={data.t} columns={series.map((s) => ({ label: s.label, values: s.values, digits: fm.digits }))} />}
        </div>
      )}
    </>
  );
}
