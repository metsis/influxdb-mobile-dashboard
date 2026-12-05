interface Props {
  t: number[];
  v: (number | null)[];
  label: string;
}

const W = 100;
const H = 32;

/** Tiny SVG trend line. Nulls break the line instead of bridging gaps. */
export function Sparkline({ t, v, label }: Props) {
  const vals = v.filter((x): x is number => x !== null);
  if (t.length < 2 || vals.length < 2) return <div className="spark spark--empty" aria-hidden />;

  const t0 = t[0]!;
  const tSpan = t[t.length - 1]! - t0 || 1;
  const min = Math.min(...vals);
  const span = Math.max(...vals) - min || 1;
  const pad = 3;

  let d = '';
  let pen = false;
  t.forEach((ti, i) => {
    const y = v[i];
    if (y === null || y === undefined) {
      pen = false;
      return;
    }
    const px = ((ti - t0) / tSpan) * W;
    const py = pad + (1 - (y - min) / span) * (H - pad * 2);
    d += `${pen ? 'L' : 'M'}${px.toFixed(2)},${py.toFixed(2)}`;
    pen = true;
  });

  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <path d={d} fill="none" stroke="var(--series-1)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
