import { useId, useMemo, useState } from 'react';
import type { SeriesPoint } from '../data/dashboard';

/**
 * Lightweight SVG charts (no chart library): single-series, thin marks,
 * recessive grid, hover tooltips and an accessible table fallback.
 */

const W = 520;
const H = 200;
const PAD = { l: 36, r: 10, t: 14, b: 26 };

function niceMax(v: number) {
  const p = Math.pow(10, Math.floor(Math.log10(v || 1)));
  return Math.ceil(v / p) * p;
}

function fmt(n: number) {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n);
}

function Grid({ max }: { max: number }) {
  const ticks = [0, 0.5, 1];
  return (
    <g className="chart__grid">
      {ticks.map((t) => {
        const y = PAD.t + (1 - t) * (H - PAD.t - PAD.b);
        return (
          <g key={t}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y} y2={y} />
            <text x={PAD.l - 8} y={y + 3} textAnchor="end">
              {fmt(Math.round(max * t))}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export function DataTable({ caption, unit, points }: { caption: string; unit: string; points: SeriesPoint[] }) {
  return (
    <table className="chart__table">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Period</th>
          <th scope="col">Value ({unit})</th>
        </tr>
      </thead>
      <tbody>
        {points.map((p) => (
          <tr key={p.x}>
            <th scope="row">{p.x}</th>
            <td>{p.y}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function LineChart({ points, unit, label }: { points: SeriesPoint[]; unit: string; label: string }) {
  const id = useId().replace(/:/g, '');
  const [hover, setHover] = useState<number | null>(null);
  const max = useMemo(() => niceMax(Math.max(...points.map((p) => p.y)) * 1.1), [points]);
  const xs = (i: number) => PAD.l + (i / (points.length - 1)) * (W - PAD.l - PAD.r);
  const ys = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${xs(i).toFixed(1)},${ys(p.y).toFixed(1)}`).join(' ');
  const area = `${d} L${xs(points.length - 1)},${H - PAD.b} L${xs(0)},${H - PAD.b} Z`;
  return (
    <figure className="chart">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${label}. ${points.map((p) => `${p.x}: ${p.y} ${unit}`).join(', ')}`}
        onPointerMove={(e) => {
          const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
          const x = ((e.clientX - r.left) / r.width) * W;
          const i = Math.round(((x - PAD.l) / (W - PAD.l - PAD.r)) * (points.length - 1));
          setHover(Math.max(0, Math.min(points.length - 1, i)));
        }}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <linearGradient id={`g${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--series)" stopOpacity="0.28" />
            <stop offset="1" stopColor="var(--series)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <Grid max={max} />
        <path className="chart__area" d={area} fill={`url(#g${id})`} />
        <path className="chart__line" d={d} pathLength={1} />
        {points.map((p, i) => (
          <text key={p.x} className="chart__x" x={xs(i)} y={H - 8} textAnchor="middle">
            {p.x}
          </text>
        ))}
        {hover !== null && (
          <g className="chart__hover">
            <line x1={xs(hover)} x2={xs(hover)} y1={PAD.t} y2={H - PAD.b} />
            <circle cx={xs(hover)} cy={ys(points[hover].y)} r={4.5} />
          </g>
        )}
      </svg>
      {hover !== null && (
        <div className="chart__tip" style={{ left: `${(xs(hover) / W) * 100}%` }}>
          <b>{points[hover].y}</b> {unit}
          <span>{points[hover].x}h</span>
        </div>
      )}
    </figure>
  );
}

export function BarChart({ points, unit, label }: { points: SeriesPoint[]; unit: string; label: string }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = useMemo(() => niceMax(Math.max(...points.map((p) => p.y)) * 1.1), [points]);
  const inner = W - PAD.l - PAD.r;
  const step = inner / points.length;
  const bw = Math.min(28, step * 0.55);
  const ys = (v: number) => PAD.t + (1 - v / max) * (H - PAD.t - PAD.b);
  const base = H - PAD.b;
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}. ${points.map((p) => `${p.x}: ${p.y} ${unit}`).join(', ')}`}>
        <Grid max={max} />
        {points.map((p, i) => {
          const x = PAD.l + i * step + (step - bw) / 2;
          const y = ys(p.y);
          const h = base - y;
          const r = Math.min(4, h);
          // rounded data-end, square at the baseline
          const path = `M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${base} Z`;
          return (
            <g key={p.x} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)}>
              <rect x={PAD.l + i * step} y={PAD.t} width={step} height={base - PAD.t} fill="transparent" />
              <path className={`chart__bar ${hover === i ? 'is-hover' : ''}`} d={path} style={{ animationDelay: `${i * 60}ms` }} />
              <text className="chart__x" x={x + bw / 2} y={H - 8} textAnchor="middle">
                {p.x}
              </text>
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="chart__tip" style={{ left: `${((PAD.l + hover * step + step / 2) / W) * 100}%` }}>
          <b>{points[hover].y}</b> {unit}
          <span>{points[hover].x}</span>
        </div>
      )}
    </figure>
  );
}

export function Meter({ value, label }: { value: number; label: string }) {
  return (
    <div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label={label}>
      <div className="meter__head">
        <span>{label}</span>
        <b>{Math.round(value * 100)}%</b>
      </div>
      <div className="meter__track">
        <i style={{ transform: `scaleX(${value})` }} />
      </div>
    </div>
  );
}
