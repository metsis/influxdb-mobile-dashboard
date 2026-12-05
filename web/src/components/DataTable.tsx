import { fmt, fmtTime } from '../format';

interface Props {
  t: number[];
  columns: { label: string; values: (number | null)[]; digits: number }[];
  maxRows?: number;
}

/** Text fallback for the charts: newest rows first. */
export function DataTable({ t, columns, maxRows = 60 }: Props) {
  const rows = t.map((_, i) => i).reverse().slice(0, maxRows);
  return (
    <details className="table-view">
      <summary>Show as table</summary>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Time</th>
              {columns.map((c) => (
                <th key={c.label}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((i) => (
              <tr key={t[i]}>
                <td>{fmtTime(t[i]!)}</td>
                {columns.map((c) => (
                  <td key={c.label}>{fmt(c.values[i], c.digits)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
