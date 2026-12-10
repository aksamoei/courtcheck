import Link from "next/link";
import type { ReactNode } from "react";
import type { TrialSummary } from "@/lib/courts";
import { fmtInt, fmtPct } from "@/lib/format";

export function StatTile({
  label,
  value,
  note,
  status,
}: {
  label: string;
  value: string;
  note?: ReactNode;
  status?: { tone: "good" | "warning" | "critical"; text: string };
}) {
  const icon = { good: "✓", warning: "!", critical: "▲" };
  return (
    <div className="border-t-2 border-ink pt-3">
      <div className="text-sm font-medium text-ink-2">{label}</div>
      <div className="mt-1 font-serif text-[2.6rem] font-medium leading-none tracking-tight tabular">{value}</div>
      {status && (
        <div className="mt-2.5 inline-flex items-center gap-1.5 text-sm text-ink">
          <span
            aria-hidden
            className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold text-white"
            style={{ background: `var(--status-${status.tone})` }}
          >
            {icon[status.tone]}
          </span>
          {status.text}
        </div>
      )}
      {note && <div className="mt-2 text-sm text-ink-2">{note}</div>}
    </div>
  );
}

/** Tall segmented bar: one whole (listed trials) split into outcomes. */
export function TrialOutcomeBar({ t }: { t: TrialSummary }) {
  const parts = [
    { key: "effective", label: "Went ahead", value: t.effective, color: "var(--series-1)" },
    {
      key: "cracked",
      label: "Cracked (ended without trial, e.g. late guilty plea)",
      value: t.cracked,
      color: "var(--series-2)",
    },
    {
      key: "ineffective",
      label: "Ineffective (didn’t go ahead, re-listed)",
      value: t.ineffective,
      color: "var(--series-3)",
    },
  ];
  const total = t.listed || 1;
  return (
    <figure>
      <div
        className="flex h-5 w-full gap-[2px]"
        role="img"
        aria-label={parts.map((p) => `${p.label}: ${fmtPct(p.value / total)}`).join(", ")}
      >
        {parts.map((p) =>
          p.value > 0 ? (
            <div
              key={p.key}
              title={`${p.label}: ${fmtInt(p.value)} (${fmtPct(p.value / total)})`}
              className="rounded-sm"
              style={{ width: `${(p.value / total) * 100}%`, background: p.color }}
            />
          ) : null,
        )}
      </div>
      <figcaption className="mt-3 grid gap-1.5 text-sm sm:grid-cols-3">
        {parts.map((p) => (
          <div key={p.key} className="flex items-start gap-2">
            <span aria-hidden className="mt-1 h-3 w-3 shrink-0 rounded-sm" style={{ background: p.color }} />
            <span>
              <span className="text-ink-2">{p.label}</span>{" "}
              <span className="font-semibold tabular">
                {fmtInt(p.value)} ({fmtPct(p.value / total)})
              </span>
            </span>
          </div>
        ))}
      </figcaption>
    </figure>
  );
}

export function DataTable({ caption, head, rows }: { caption: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-ink-2 hover:text-ink">Show the data as a table</summary>
      <table className="mt-2 w-full border-collapse tabular">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} className="border-b border-rule py-1.5 pr-4 text-left font-medium text-ink-2">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className="border-b border-rule py-1.5 pr-4">
                  {typeof c === "number" ? fmtInt(c) : c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="mt-14 scroll-mt-8">
      <h2 className="flex items-baseline gap-3 font-serif text-[1.85rem] font-semibold leading-tight tracking-tight">
        <span aria-hidden className="inline-block h-[3px] w-5 shrink-0 -translate-y-[0.3em] bg-ribbon" />
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Breadcrumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-ink-2">
      {items.map((it, i) => (
        <span key={it.label}>
          {i > 0 && <span className="mx-1.5">/</span>}
          {it.href ? (
            <Link href={it.href} className="hover:text-ink">
              {it.label}
            </Link>
          ) : (
            <span aria-current="page">{it.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}

function sharePct(r: number): string {
  if (r > 0 && r < 0.001) return "<0.1%";
  return `${(r * 100).toFixed(r > 0 && r < 0.0095 ? 1 : 0)}%`;
}

/**
 * Horizontal bars: label, bar, value. Values sit in their own right-aligned
 * column so they line up; on narrow screens the bar drops below the label.
 * With `total`, values are shares of the whole plus the count.
 */
export function BarList({ items, total }: { items: { label: string; count: number }[]; total?: number }) {
  const shown = items.filter((o) => o.count > 0);
  const max = Math.max(...shown.map((i) => i.count), 1);
  return (
    <ul className="max-w-2xl space-y-2.5 text-sm sm:space-y-1.5">
      {shown.map((o) => (
        <li
          key={o.label}
          className={`grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 ${
            total != null
              ? "sm:grid-cols-[minmax(8rem,13rem)_1fr_8rem]"
              : "sm:grid-cols-[minmax(8rem,13rem)_1fr_3.5rem]"
          }`}
        >
          <span className="text-ink-2">{o.label}</span>
          <span className="col-span-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1">
            <span
              className="block h-2.5 min-w-[2px] rounded-r-sm sm:h-3"
              style={{ width: `${(o.count / max) * 100}%`, background: "var(--series-1)" }}
            />
          </span>
          <span className="whitespace-nowrap text-right tabular sm:col-start-3">
            {total != null ? (
              <>
                {total > 0 ? sharePct(o.count / total) : "–"} <span className="text-ink-3">({fmtInt(o.count)})</span>
              </>
            ) : (
              fmtInt(o.count)
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A framed chart: title, optional note, the chart, then its data table. */
export function Figure({
  title,
  note,
  table,
  children,
}: {
  title: string;
  note?: ReactNode;
  table?: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className="min-w-0 rounded-lg border border-rule bg-surface p-4 sm:p-5">
      <figcaption className="mb-3">
        <span className="font-semibold">{title}</span>
        {note && <span className="mt-0.5 block text-sm text-ink-2">{note}</span>}
      </figcaption>
      {children}
      {table}
    </figure>
  );
}
