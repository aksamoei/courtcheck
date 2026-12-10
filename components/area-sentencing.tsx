import Link from "next/link";
import { Section } from "@/components/ui";
import { fmtInt, fmtPct } from "@/lib/format";
import { fmtGbp, fmtTerm, getOffence, pfaLabel, sentencing } from "@/lib/sentencing";

const pct = (r: number | null | undefined) => fmtPct(r, r != null && r > 0 && r < 0.01 ? 1 : 0);

/** Same unit for both figures in a row, so they compare at a glance. */
function termPair(here: number | null, ew: number | null) {
  if (here == null || ew == null) return fmtTerm(here);
  const years = Math.max(here, ew) >= 24;
  const one = (n: number) => n.toFixed(1).replace(/\.0$/, "");
  const f = (m: number) => (years ? `${one(m / 12)} years` : `${one(m)} months`);
  return (
    <>
      {f(here)} <span className="text-ink-3">({f(ew)})</span>
    </>
  );
}

/**
 * Sentences for a list of offences in the court's police force area, against England and Wales.
 * "crown" shows the average prison term; "magistrates" the average fine.
 */
export function AreaSentencing({
  pfa,
  courtName,
  slugs,
  kind,
}: {
  pfa: string;
  courtName: string;
  slugs: string[];
  kind: "crown" | "magistrates";
}) {
  const rows = slugs
    .map((slug) => getOffence(slug))
    .filter((o) => o != null)
    .map((o) => ({ o, a: o.areas.find((x) => x.name === pfa) }))
    .filter((r) => r.a && r.a.custodyRate != null);
  if (rows.length === 0) return null;
  const th = "border-b border-rule px-3 py-2 text-right font-medium";
  const td = "border-b border-rule px-3 py-2 text-right";
  return (
    <Section id="sentencing" title="Sentences in this area">
      <p className="max-w-3xl text-ink-2">
        Sentencing figures are published by police force area, not by court. {courtName} is in {pfaLabel(pfa)}. These
        are sentences for common {kind === "crown" ? "Crown Court" : "magistrates’ court"} offences there from{" "}
        {sentencing.latestLabel}, from all courts in the area, compared with England and Wales.
      </p>
      <div className="mt-4 overflow-x-auto rounded-lg border border-rule bg-surface">
        <table className="w-full min-w-[38rem] border-collapse text-sm tabular">
          <thead>
            <tr className="text-left text-ink-2">
              <th className="border-b border-rule px-3 py-2 font-medium">Offence</th>
              <th className={th}>Sentenced here</th>
              <th className={th}>Sent to prison (E&amp;W)</th>
              <th className={th}>{kind === "crown" ? "Average prison sentence (E&W)" : "Average fine (E&W)"}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ o, a }) => (
              <tr key={o.slug}>
                <td className="border-b border-rule px-3 py-2">
                  <Link href={`/sentencing/${o.slug}#areas`} className="link">
                    {o.name}
                  </Link>
                </td>
                <td className={td}>{fmtInt(a!.sentenced)}</td>
                <td className={td}>
                  {pct(a!.custodyRate)} <span className="text-ink-3">({pct(o.latest.custodyRate)})</span>
                </td>
                <td className={td}>
                  {kind === "crown" ? (
                    termPair(a!.avgCustodyMonths, o.latest.avgCustodyMonths)
                  ) : (
                    <>
                      {fmtGbp(a!.avgFine)} <span className="text-ink-3">({fmtGbp(o.latest.avgFine)})</span>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-ink-3">
        Differences partly reflect the mix of cases, not just how strict local courts are. Offences with fewer than{" "}
        {sentencing.minArea} people sentenced in the area are left out.{" "}
        <Link href="/sentencing" className="link">
          All offences
        </Link>
        .
      </p>
    </Section>
  );
}
