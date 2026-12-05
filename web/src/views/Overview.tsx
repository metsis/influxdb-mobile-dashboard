import { useOverview } from '../api';
import { SensorCard } from '../components/SensorCard';
import { useNow } from '../hooks';
import { ago } from '../format';

export function Overview() {
  const { data, error, isPending, isFetching, refetch } = useOverview();
  const now = useNow();

  return (
    <>
      <header className="topbar">
        <h1>Sensors</h1>
        <button type="button" className="icon-btn" onClick={() => refetch()} disabled={isFetching} aria-label="Refresh">
          <span className={isFetching ? 'spin' : ''} aria-hidden>
            ↻
          </span>
        </button>
      </header>
      {error && <p className="error">Couldn’t load data: {error.message}</p>}
      {isPending && <p className="muted pad">Loading…</p>}
      {data && (
        <>
          {data.sensors.length === 0 && <p className="muted pad">No sensors found. Check the measurement, tag and field settings in .env.</p>}
          <div className="cards">
            {data.sensors.map((s) => (
              <SensorCard key={s.id} sensor={s} fields={data.fields} now={now} />
            ))}
          </div>
          <p className="muted small center">Updated {ago(data.generatedAt, now)}</p>
        </>
      )}
    </>
  );
}
