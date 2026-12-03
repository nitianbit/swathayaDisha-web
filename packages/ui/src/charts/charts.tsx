import './charts.css';
import { useId, useState, type ReactNode } from 'react';

/**
 * WQ61: small charts in plain SVG on WQ60's chart tokens (`--chart-1…8`, `--chart-grid|axis|text|surface`), after the
 * dataviz method: the form fits the job, colour follows the entity (never its rank), thin marks with a 2px surface gap,
 * 4px rounded data ends, recessive hairline grid, text in text inks (never the series colour), every number also as text
 * (a caption, a legend with figures, or a table), and an accessible name for each chart and each mark. Words come from the
 * caller (`t()` there): these pieces hold no words of their own.
 */

/** A categorical colour by its fixed slot (1–8): the same entity keeps its slot whatever else is shown. */
export const chartColor = (slot: number) => `var(--chart-${Math.min(8, Math.max(1, Math.round(slot)))})`;

/** A small key mark (a rounded square) for a legend or a line of figures: identity never by colour alone. */
export function Swatch({ color }: { color: string }) {
  return <span className="chart-swatch" style={{ background: color }} aria-hidden="true" />;
}

export interface Part { id: string; label: string; value: number; color: string; /** The value as people read it ("₹320.00"). */ shown: string }

/**
 * A thin segmented bar: one whole split into parts, read beside the figures that name each part (no text on it; the line
 * of figures with its swatches is the legend). Widths are proportional; a part at zero draws nothing. Hover or focus on a
 * part gives its name and amount; the whole bar's accessible name lists every part.
 */
export function SegmentedBar({ parts, label }: { parts: readonly Part[]; label: string }) {
  const shown = parts.filter((p) => p.value > 0);
  const total = shown.reduce((n, p) => n + p.value, 0);
  if (total <= 0) return null;
  const GAP = 2;
  const W = 1000;
  const usable = W - GAP * (shown.length - 1);
  let x = 0;
  return (
    <svg className="chart-segmented" viewBox={`0 0 ${W} 8`} preserveAspectRatio="none" role="img"
      aria-label={`${label}: ${shown.map((p) => `${p.label} ${p.shown}`).join(', ')}`}>
      {shown.map((p) => {
        const w = Math.max(1, (p.value / total) * usable);
        const seg = <rect key={p.id} x={x} y={0} width={w} height={8} fill={p.color}><title>{`${p.label} ${p.shown}`}</title></rect>;
        x += w + GAP;
        return seg;
      })}
    </svg>
  );
}

export interface Column {
  id: string;
  /** The tick under the column ("Mon"). */
  tick: string;
  /** The column's full name for its accessible name and the table ("Mon, 23 Nov"). */
  name: string;
  value: number;
  shown: string;
  /** A short form for the label on the column's cap ("₹1,200"); `shown` when absent. */
  cap?: string;
  /** A second figure for the tooltip and the table ("3 entries"). */
  detail?: string;
}

/**
 * Columns of one series over a short time (a week): one colour, columns ≤ 24px with a 4px rounded top, square at the
 * baseline; a hairline grid at the top value and the baseline; the largest and the `current` column labelled at their cap,
 * every other figure in its tooltip and the table under "tableLabel". WQ60c: one tab stop per chart: the table (every
 * figure, by keyboard and screen reader); the drawing is one image named by the title. The day ticks are HTML under the
 * drawing, so they keep their size (17 px) on a phone however the drawing scales.
 */
export function ColumnChart({ title, columns, current, tableLabel, headers }: {
  title: string; columns: readonly Column[]; current?: string; tableLabel: string; headers: { name: string; value: string; detail?: string };
}) {
  const id = useId();
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(0, ...columns.map((c) => c.value));
  const H = 120;
  const TOP = 24;
  const BOTTOM = 4;
  const slot = 56;
  const W = slot * columns.length;
  const bar = Math.min(24, slot - 12);
  const peak = columns.find((c) => c.value === max && max > 0)?.id;
  const y = (v: number) => (max > 0 ? TOP + (H - TOP) * (1 - v / max) : H);
  return (
    <figure className="chart-figure" aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`} className="chart-title">{title}</figcaption>
      <svg className="chart-columns" viewBox={`0 0 ${W} ${H + BOTTOM}`} role="img" aria-labelledby={`${id}-t`}>
        <line x1={0} x2={W} y1={TOP} y2={TOP} className="chart-grid" />
        <line x1={0} x2={W} y1={H} y2={H} className="chart-axis" />
        {columns.map((c, i) => {
          const cx = i * slot + slot / 2;
          const top = y(c.value);
          const h = Math.max(0, H - top);
          const r = Math.min(4, h, bar / 2);
          const labelled = c.id === peak || c.id === current || hover === c.id;
          return (
            <g key={c.id} className={c.id === current ? 'chart-col chart-col--current' : 'chart-col'}
              onMouseEnter={() => setHover(c.id)} onMouseLeave={() => setHover(null)}>
              <title>{`${c.name}: ${c.shown}${c.detail ? ` · ${c.detail}` : ''}`}</title>
              {/* The hit target is the whole slot, taller than the mark. */}
              <rect x={i * slot} y={0} width={slot} height={H + BOTTOM} fill="transparent" />
              {h > 0 && <path d={columnPath(cx - bar / 2, top, bar, h, r)} className="chart-col-mark" />}
              {labelled && c.value > 0 && <text x={cx} y={top - 6} textAnchor="middle" className="chart-value">{c.cap ?? c.shown}</text>}
            </g>
          );
        })}
      </svg>
      <ol className="chart-ticks" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}>
        {columns.map((c) => <li key={c.id} className={c.id === current ? 'chart-tick chart-tick--current' : 'chart-tick'}>{c.tick}</li>)}
      </ol>
      <details className="chart-table">
        <summary>{tableLabel}</summary>
        <table className="j-table">
          <thead><tr><th scope="col">{headers.name}</th><th scope="col">{headers.value}</th>{headers.detail && <th scope="col">{headers.detail}</th>}</tr></thead>
          <tbody>{columns.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.shown}</td>{headers.detail && <td>{c.detail ?? ''}</td>}</tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}

/** A column with a rounded top (radius r) and a square foot on the baseline. */
function columnPath(x: number, top: number, w: number, h: number, r: number) {
  const b = top + h;
  // i18n-ignore: an SVG path, not words
  return `M${x},${b} V${top + r} Q${x},${top} ${x + r},${top} H${x + w - r} Q${x + w},${top} ${x + w},${top + r} V${b} Z`;
}

export interface Row { id: string; label: ReactNode; value: number; shown: string; detail?: string }

/**
 * Ranked horizontal bars (compare parts of one whole): one hue, largest first, each row its name, a bar from one baseline
 * (≤ 24px, 4px rounded end) and its figure as text; negative values (net of refunds) draw no bar and keep their figure.
 */
export function BarList({ title, rows, color = chartColor(1) }: { title: string; rows: readonly Row[]; color?: string }) {
  const id = useId();
  const sorted = [...rows].sort((a, b) => b.value - a.value);
  const max = Math.max(0, ...sorted.map((r) => r.value));
  return (
    <figure className="chart-figure" aria-labelledby={`${id}-t`}>
      <figcaption id={`${id}-t`} className="chart-title">{title}</figcaption>
      <ul className="chart-barlist">
        {sorted.map((r) => (
          <li key={r.id} className="chart-barrow">
            <span className="chart-barname">{r.label}</span>
            <span className="chart-bartrack" aria-hidden="true">
              {max > 0 && r.value > 0 && <span className="chart-barfill" style={{ width: `${(r.value / max) * 100}%`, background: color }} />}
            </span>
            <span className="chart-barvalue">{r.shown}{r.detail && <span className="chart-bardetail">{r.detail}</span>}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

/** A loading stand-in the size of a chart (data-gated: no chart until its numbers are read). */
export function ChartSkeleton({ label }: { label: string }) {
  return <div className="chart-skeleton" role="status" aria-label={label} />;
}
