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
    <div className="rounded-lg border border-rule bg-surface p-4">
      <div className="text-sm text-ink-2">{label}</div>
      <div className="mt-1 text-3xl font-semibold tabular">{value}</div>
      {status && (
        <div className="mt-2 inline-flex items-center gap-1.5 text-sm text-ink">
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
    { key: "cracked", label: "Cracked (ended without trial, e.g. late guilty plea)", value: t.cracked, color: "var(--series-2)" },
    { key: "ineffective", label: "Ineffective (didn't go ahead, re-listed)", value: t.ineffective, color: "var(--series-3)" },
  ];
  const total = t.listed || 1;
  return (
    <figure>
      <div
        className="flex h-7 w-full gap-[2px]"
        role="img"
        aria-label={parts.map((p) => `${p.label}: ${fmtPct(p.value / total)}`).join(", ")}
      >
        {parts.map((p) =>
          p.value > 0 ? (
            <div
              key={p.key}
              title={`${p.label}: ${fmtInt(p.value)} (${fmtPct(p.value / total)})`}
              className="flex items-center rounded px-2 text-xs font-semibold text-white"
              style={{ width: `${(p.value / total) * 100}%`, background: p.color }}
            >
              {p.value / total >= 0.12 ? fmtPct(p.value / total) : ""}
            </div>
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
    <section id={id} className="mt-12 scroll-mt-8">
      <h2 className="font-serif text-2xl font-semibold tracking-tight">{title}</h2>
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

/** Horizontal bars for parts of one whole: label, bar, count and share. */
export function BarList({ items, total, labelWidth = "13rem" }: { items: { label: string; count: number }[]; total: number; labelWidth?: string }) {
  const max = Math.max(...items.map((i) => i.count), 1);
  return (
    <ul className="max-w-2xl space-y-1.5 text-sm">
      {items.filter((o) => o.count > 0).map((o) => (
        <li key={o.label} className="grid items-center gap-3" style={{ gridTemplateColumns: `minmax(8rem, ${labelWidth}) 1fr` }}>
          <span className="text-ink-2">{o.label}</span>
          <span className="flex items-center gap-2">
            {o.count > 0 && (
              <span className="h-3 rounded-r" style={{ width: `${(o.count / max) * 75}%`, background: "var(--series-1)" }} />
            )}
            <span className="tabular whitespace-nowrap">
              {total > 0 ? sharePct(o.count / total) : "–"}{" "}
              <span className="text-ink-3">({fmtInt(o.count)})</span>
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}
