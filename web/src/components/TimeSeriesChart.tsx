import { useEffect, useRef } from 'react';
import uPlot from 'uplot';
import { fmt, fmtTime } from '../format';
import { useColorScheme } from '../hooks';

export interface ChartSeries {
  label: string;
  values: (number | null)[];
  /** CSS custom property name holding the color, e.g. '--series-1' */
  colorVar: string;
}

interface Props {
  t: number[];
  series: ChartSeries[];
  digits: number;
  unit: string;
  height?: number;
}

/** Lets a finger drag the crosshair. touch-action: pan-y (in CSS) keeps vertical page scrolling working. */
function touchCursor(): uPlot.Plugin {
  return {
    hooks: {
      init: (u) => {
        const move = (e: TouchEvent) => {
          const touch = e.touches[0];
          if (!touch) return;
          const r = u.over.getBoundingClientRect();
          u.setCursor({ left: touch.clientX - r.left, top: touch.clientY - r.top });
        };
        u.over.addEventListener('touchstart', move, { passive: true });
        u.over.addEventListener('touchmove', move, { passive: true });
      },
    },
  };
}

export function TimeSeriesChart({ t, series, digits, unit, height = 200 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const scheme = useColorScheme();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const css = getComputedStyle(el);
    const v = (name: string) => css.getPropertyValue(name).trim();
    const ink = v('--text-secondary');
    const font = '11px system-ui, -apple-system, "Segoe UI", sans-serif';
    const axisBase = { stroke: ink, font, grid: { stroke: v('--grid'), width: 1 }, ticks: { stroke: v('--axis'), width: 1, size: 4 } };

    const opts: uPlot.Options = {
      width: el.clientWidth,
      height,
      cursor: { drag: { x: true, y: false }, points: { size: 8 } },
      legend: { live: true },
      scales: { x: { time: true } },
      axes: [axisBase, { ...axisBase, size: 44, ticks: { show: false }, values: (_u, splits) => splits.map((s) => fmt(s, digits)) }],
      series: [
        { value: (_u, x) => (x == null ? '–' : fmtTime(x)) },
        ...series.map((s) => ({
          label: s.label,
          stroke: v(s.colorVar),
          width: 2,
          points: { show: false },
          value: (_u: uPlot, y: number | null) => (y == null ? '–' : `${fmt(y, digits)}${unit ? ` ${unit}` : ''}`),
        })),
      ],
      plugins: [touchCursor()],
    };

    const plot = new uPlot(opts, [t, ...series.map((s) => s.values)] as uPlot.AlignedData, el);
    const ro = new ResizeObserver(() => plot.setSize({ width: el.clientWidth, height }));
    ro.observe(el);
    return () => {
      ro.disconnect();
      plot.destroy();
    };
  }, [t, series, digits, unit, height, scheme]);

  return <div ref={ref} className="chart" />;
}
