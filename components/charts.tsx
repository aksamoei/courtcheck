"use client";

import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";

type Point = { label: string; value: number };
type Format = "int" | "pct" | "months" | "gbp" | "weeks";

const FORMATS: Record<Format, (v: number) => string> = {
  int: (v) => Math.round(v).toLocaleString("en-GB"),
  pct: (v) => `${Math.round(v * 100)}%`,
  months: (v) => `${Number.isInteger(v) ? v : v.toFixed(1)} mo`,
  gbp: (v) => `£${Math.round(v).toLocaleString("en-GB")}`,
  weeks: (v) => `${Math.round(v)} wk`,
};

const PAD = { top: 18, right: 58, bottom: 30, left: 50 };
const FONT = 12; // px, constant at every width: the SVG is drawn 1:1 with its box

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

/** Width of the chart's box in CSS px, so text never scales with the drawing. */
function useWidth(ref: RefObject<HTMLDivElement | null>): number {
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

const heightFor = (w: number) => (w < 480 ? 200 : 240);

/** Which x labels fit: all, or every nth, always keeping the last. */
function labelEvery(count: number, innerWidth: number, labelWidth: number): (i: number) => boolean {
  const step = Math.max(1, Math.ceil((count * labelWidth) / innerWidth));
  return (i) => (count - 1 - i) % step === 0;
}

function Tooltip({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <div
      role="presentation"
      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-sm border border-ink bg-surface px-2.5 py-1.5 text-xs shadow-[2px_2px_0_var(--ink)]"
      style={{ left: x, top: y - 12 }}
    >
      {children}
    </div>
  );
}

function YAxis({
  ticks,
  y,
  w,
  format,
}: {
  ticks: number[];
  y: (v: number) => number;
  w: number;
  format: (v: number) => string;
}) {
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={w - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--grid)" strokeWidth={1} />
          <text x={PAD.left - 10} y={y(t)} dy="0.32em" textAnchor="end" fontSize={FONT} fill="var(--ink-3)">
            {format(t)}
          </text>
        </g>
      ))}
    </>
  );
}

/** Single-series line chart with area wash, crosshair + tooltip, and end label. */
export function LineChart({ points, format: fmt = "int", title }: { points: Point[]; format?: Format; title: string }) {
  const format = FORMATS[fmt];
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const H = heightFor(W);
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const { max, ticks } = axis(Math.max(...points.map((p) => p.value)));
  const iw = W - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const quarterly = points.some((p) => /Q\d$/.test(p.label));
  const xs = points.map((p, i) => ({
    i,
    text: quarterly ? (p.label.endsWith("Q1") ? p.label.slice(0, 4) : null) : p.label,
  }));
  const yearly = xs.filter((l) => l.text);
  const showYear = labelEvery(yearly.length, iw, 40);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const area = `${line}L${x(points.length - 1)},${PAD.top + ih}L${x(0)},${PAD.top + ih}Z`;
  const last = points[points.length - 1];

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left - PAD.left) / iw) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  }

  return (
    <div ref={box} className="relative">
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="block max-w-full touch-pan-y select-none"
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
        <YAxis ticks={ticks} y={y} w={W} format={format} />
        {yearly.map((l, k) =>
          showYear(k) ? (
            <text key={l.i} x={x(l.i)} y={H - 8} textAnchor="middle" fontSize={FONT} fill="var(--ink-3)">
              {l.text}
            </text>
          ) : null,
        )}
        <path d={area} fill="var(--series-1)" opacity={0.1} />
        <path
          d={line}
          fill="none"
          stroke="var(--series-1)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle
          cx={x(points.length - 1)}
          cy={y(last.value)}
          r={4}
          fill="var(--series-1)"
          stroke="var(--surface-1)"
          strokeWidth={2}
        />
        <text
          x={x(points.length - 1) + 8}
          y={y(last.value)}
          dy="0.32em"
          fontSize={FONT + 1}
          fontWeight={600}
          fill="var(--ink)"
        >
          {format(last.value)}
        </text>
        {hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} stroke="var(--ink-3)" strokeWidth={1} />
            <circle
              cx={x(hover)}
              cy={y(points[hover].value)}
              r={5}
              fill="var(--series-1)"
              stroke="var(--surface-1)"
              strokeWidth={2}
            />
          </g>
        )}
      </svg>
      {hover != null && (
        <Tooltip x={x(hover)} y={y(points[hover].value)}>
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
  const box = useRef<HTMLDivElement>(null);
  const W = useWidth(box);
  const H = heightFor(W);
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
  const showLabel = labelEvery(points.length, iw, 40);

  return (
    <div ref={box} className="relative">
      {reference && (
        <div className="mb-2 flex items-center gap-2 text-xs text-ink-2">
          <span aria-hidden className="inline-block h-0 w-5 border-t border-dashed border-ink-2" />
          {reference.label}
        </div>
      )}
      <svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        className="block max-w-full select-none"
        role="img"
        aria-labelledby={id}
      >
        <title id={id}>{title}</title>
        <YAxis ticks={ticks} y={y} w={W} format={format} />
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
              {showLabel(i) && (
                <text x={cx(i)} y={H - 8} textAnchor="middle" fontSize={FONT} fill="var(--ink-3)">
                  {p.label}
                </text>
              )}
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
            strokeDasharray="4 3"
          />
        )}
      </svg>
      {hover != null && (
        <Tooltip x={cx(hover)} y={y(points[hover].value) + (reference ? 26 : 0)}>
          <span className="text-ink-2">{points[hover].label}</span>{" "}
          <span className="font-semibold tabular">{format(points[hover].value)}</span>
        </Tooltip>
      )}
    </div>
  );
}
