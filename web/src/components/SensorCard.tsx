import type { SensorSnapshot } from '@dash/shared';
import { ago, fieldMeta, fmt, fmtWithUnit } from '../format';
import { Sparkline } from './Sparkline';

function Delta({ value, digits }: { value: number | null; digits: number }) {
  if (value === null) return null;
  const rounded = Number(value.toFixed(digits));
  const arrow = rounded > 0 ? '▲' : rounded < 0 ? '▼' : '•';
  return (
    <span className="delta" title="Change over the last hour">
      {arrow} {fmt(Math.abs(rounded), digits)}
      <span className="muted"> /1h</span>
    </span>
  );
}

export function SensorCard({ sensor, fields, now }: { sensor: SensorSnapshot; fields: string[]; now: number }) {
  const present = fields.filter((f) => sensor.metrics[f]);
  const [primary, ...rest] = present;
  const p = primary ? sensor.metrics[primary] : undefined;
  const pm = primary ? fieldMeta(primary) : undefined;

  return (
    <a className={`card sensor-card${sensor.stale ? ' stale' : ''}`} href={`#/sensor/${encodeURIComponent(sensor.id)}`}>
      <div className="card-head">
        <h2>{sensor.label}</h2>
        {sensor.stale ? (
          <span className="badge-warn" role="status">
            <span aria-hidden>⚠</span> No data {ago(sensor.lastSeen, now)}
          </span>
        ) : (
          <span className="muted small">{ago(sensor.lastSeen, now)}</span>
        )}
      </div>

      {p && pm && primary && (
        <>
          <div className="hero-row">
            <span className="hero">{fmtWithUnit(p.value, primary)}</span>
            <Delta value={p.delta1h} digits={pm.digits} />
          </div>
          <Sparkline t={p.spark.t} v={p.spark.v} label={`${pm.label}, last 24 hours`} />
          <div className="muted small">
            24h min {fmt(p.min24h, pm.digits)} · max {fmt(p.max24h, pm.digits)}
          </div>
        </>
      )}

      {rest.length > 0 && (
        <dl className="secondary">
          {rest.map((f) => {
            const m = sensor.metrics[f]!;
            const fm = fieldMeta(f);
            return (
              <div key={f}>
                <dt>{fm.short}</dt>
                <dd>
                  <span className="value">{fmtWithUnit(m.value, f)}</span>
                  <span className="muted small">
                    {fmt(m.min24h, fm.digits)}–{fmt(m.max24h, fm.digits)}
                  </span>
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </a>
  );
}
