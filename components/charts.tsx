"use client";

import { useId, useRef, useState } from "react";

type Point = { label: string; value: number };
type Format = "int" | "pct" | "months" | "gbp";

const FORMATS: Record<Format, (v: number) => string> = {
  int: (v) => Math.round(v).toLocaleString("en-GB"),
  pct: (v) => `${Math.round(v * 100)}%`,
  months: (v) => `${Number.isInteger(v) ? v : v.toFixed(1)} mo`,
  gbp: (v) => `£${Math.round(v).toLocaleString("en-GB")}`,
};

const W = 640;
const H = 220;
const PAD = { top: 16, right: 56, bottom: 28, left: 48 };

/** Clean axis: a round step (1, 2 or 5 × 10^n) and a max that is a whole number of steps. */
function axis(v: number): { max: number; ticks: number[] } {
  if (v <= 0) return { max: 1, ticks: [0, 1] };
  const raw = v / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  const step = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
  const n = Math.ceil(v / step);
  return { max: n * step, ticks: Array.from({ length: n + 1 }, (_, i) => i * step) };
}

function Tooltip({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  // x, y in % of the chart box
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-rule bg-surface px-2.5 py-1.5 text-xs shadow-sm whitespace-nowrap"
      style={{ left: `${x}%`, top: `calc(${y}% - 10px)` }}
    >
      {children}
    </div>
  );
}

/** Single-series line chart with area wash, crosshair + tooltip, and end label. */
export function LineChart({
  points,
  format: fmt = "int",
  title,
}: {
  points: Point[];
  format?: Format;
  title: string;
}) {
  const format = FORMATS[fmt];
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const id = useId();
  const { max, ticks } = axis(Math.max(...points.map((p) => p.value)));
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const quarterly = points.some((p) => /Q\d$/.test(p.label));
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const area = `${line}L${x(points.length - 1)},${PAD.top + ih}L${x(0)},${PAD.top + ih}Z`;
  const last = points[points.length - 1];

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const box = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    const i = Math.round(((px - PAD.left) / iw) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  }

  return (
    <div className="relative">
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto touch-none select-none"
        role="img"
        aria-labelledby={id}
        tabIndex={0}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") setHover((h) => Math.min(points.length - 1, (h ?? -1) + 1));
          if (e.key === "ArrowLeft") setHover((h) => Math.max(0, (h ?? points.length) - 1));
        }}
        onBlur={() => setHover(null)}
      >
        <title id={id}>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--ink-3)">
              {format(t)}
            </text>
          </g>
        ))}
        {points.map((p, i) =>
          quarterly ? (
            p.label.endsWith("Q1") ? (
              <text key={p.label} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--ink-3)">
                {p.label.slice(0, 4)}
              </text>
            ) : null
          ) : (
            <text key={p.label} x={x(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--ink-3)">
              {p.label}
            </text>
          ),
        )}
        <path d={area} fill="var(--series-1)" opacity={0.1} />
        <path d={line} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(points.length - 1)} cy={y(last.value)} r={4} fill="var(--series-1)" stroke="var(--surface-1)" strokeWidth={2} />
        <text x={x(points.length - 1) + 8} y={y(last.value)} dy="0.32em" fontSize={12} fontWeight={600} fill="var(--ink)">
          {format(last.value)}
        </text>
        {hover != null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--ink-3)" strokeWidth={1} />
            <circle cx={x(hover)} cy={y(points[hover].value)} r={5} fill="var(--series-1)" stroke="var(--surface-1)" strokeWidth={2} />
          </g>
        )}
      </svg>
      {hover != null && (
        <Tooltip x={(x(hover) / W) * 100} y={(y(points[hover].value) / H) * 100}>
          <span className="text-ink-2">{points[hover].label}</span>{" "}
          <span className="font-semibold tabular">{format(points[hover].value)}</span>
        </Tooltip>
      )}
    </div>
  );
}

/** Single-series column chart with optional labelled reference line. */
export function ColumnChart({
  points,
  format: fmt,
  title,
  reference,
}: {
  points: Point[];
  format: Format;
  title: string;
  reference?: { value: number; label: string };
}) {
  const format = FORMATS[fmt];
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const { max, ticks } = axis(Math.max(...points.map((p) => p.value), reference?.value ?? 0));
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const band = iw / points.length;
  const bw = Math.min(24, band * 0.6);
  const cx = (i: number) => PAD.left + band * i + band / 2;
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const r = 4;

  return (
    <div className="relative">
      {reference && (
        <div className="mb-1 flex items-center gap-2 text-xs text-ink-2">
          <span aria-hidden className="inline-block h-px w-5" style={{ background: "var(--ink-2)" }} />
          {reference.label}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto select-none" role="img" aria-labelledby={id}>
        <title id={id}>{title}</title>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--ink-3)">
              {format(t)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const top = y(p.value);
          const h = PAD.top + ih - top;
          const x0 = cx(i) - bw / 2;
          const rr = Math.min(r, h);
          const d = `M${x0},${PAD.top + ih}V${top + rr}Q${x0},${top} ${x0 + rr},${top}H${x0 + bw - rr}Q${x0 + bw},${top} ${x0 + bw},${top + rr}V${PAD.top + ih}Z`;
          return (
            <g
              key={p.label}
              tabIndex={0}
              onPointerEnter={() => setHover(i)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${p.label}: ${format(p.value)}`}
            >
              {/* hit target larger than the mark */}
              <rect x={cx(i) - band / 2} y={PAD.top} width={band} height={ih} fill="transparent" />
              <path d={d} fill="var(--series-1)" opacity={hover == null || hover === i ? 1 : 0.55} />
              <text x={cx(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--ink-3)">
                {p.label}
              </text>
            </g>
          );
        })}
        {reference && (
          <line
            pointerEvents="none"
            x1={PAD.left}
            x2={W - PAD.right}
            y1={y(reference.value)}
            y2={y(reference.value)}
            stroke="var(--ink-2)"
            strokeWidth={1}
          />
        )}
      </svg>
      {hover != null && (
        <Tooltip x={(cx(hover) / W) * 100} y={(y(points[hover].value) / H) * 100}>
          <span className="text-ink-2">{points[hover].label}</span>{" "}
          <span className="font-semibold tabular">{format(points[hover].value)}</span>
        </Tooltip>
      )}
    </div>
  );
}
