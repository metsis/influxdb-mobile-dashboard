import type { Range } from '@dash/shared';
import { useHashPath, useStoredState } from './hooks';
import { isRange } from './ranges';
import { Compare } from './views/Compare';
import { Overview } from './views/Overview';
import { SensorDetail } from './views/SensorDetail';

const anyString = (v: string): v is string => v.length > 0;

export function App() {
  const path = useHashPath();
  const [range, setRange] = useStoredState<Range>('range', '24h', isRange);
  const [field, setField] = useStoredState<string>('compareField', 'temperature', anyString);

  const sensorMatch = /^\/sensor\/(.+)$/.exec(path);
  const tab = path.startsWith('/compare') ? 'compare' : 'overview';

  let view;
  if (sensorMatch) view = <SensorDetail id={decodeURIComponent(sensorMatch[1]!)} range={range} setRange={setRange} />;
  else if (tab === 'compare') view = <Compare field={field} setField={setField} range={range} setRange={setRange} />;
  else view = <Overview />;

  return (
    <>
      <main>{view}</main>
      <nav className="tabbar" aria-label="Sections">
        <a href="#/" className={tab === 'overview' ? 'on' : ''} aria-current={tab === 'overview' && !sensorMatch ? 'page' : undefined}>
          <span aria-hidden>◉</span>
          Overview
        </a>
        <a href="#/compare" className={tab === 'compare' ? 'on' : ''} aria-current={tab === 'compare' ? 'page' : undefined}>
          <span aria-hidden>≋</span>
          Compare
        </a>
      </nav>
    </>
  );
}
