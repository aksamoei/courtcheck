import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/ui";
import { fmtInt, fmtPct, quarterEnd } from "@/lib/format";
import { courtsInArea, getAreas, getMagsCourts, mags, magsNational } from "@/lib/magistrates";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Magistrates’ courts in England and Wales: delays by area",
  description:
    "Every magistrates’ court in England and Wales, with address and opening times, plus cases waiting, trial delays and how long cases take in each area.",
  path: "/magistrates-courts",
});

const REGION_ORDER = ["London", "South East", "South West", "Midlands", "North West", "North East", "Wales"];

export default function MagistratesCourts() {
  const nat = magsNational;
  const courts = getMagsCourts();
  const areas = getAreas().sort(([, a], [, b]) => (b.caseload.backlogMonths ?? -1) - (a.caseload.backlogMonths ?? -1));
  const regions = [
    ...REGION_ORDER.filter((r) => areas.some(([, a]) => a.region === r)),
    ...[...new Set(areas.map(([, a]) => a.region))].filter((r) => !REGION_ORDER.includes(r)),
  ];
  const th = "border-b border-rule px-3 py-2 text-right font-medium";
  const td = "border-b border-rule px-3 py-2 text-right";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
        Magistrates’ courts
      </h1>
      <p className="mt-3 max-w-3xl text-ink-2">
        Almost every criminal case starts in a magistrates’ court, and most finish there. Find your court for its
        address and opening times, and see how busy its area is: figures are published for {areas.length} local justice
        areas rather than for each building. Caseload at the {quarterEnd(nat.caseload.asOf)}; trials {nat.trials.period}
        . Source:{" "}
        <a className="link" href={mags.source.url}>
          Ministry of Justice
        </a>
        .
      </p>

      <Section title="Find your court">
        <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
          {regions.map((region) => {
            const inRegion = courts
              .filter((c) => mags.areas[c.lja]?.region === region)
              .sort((a, b) => a.place.localeCompare(b.place));
            return (
              <div key={region}>
                <h3 className="eyebrow flex items-baseline justify-between border-b-2 border-ink pb-2">
                  {region}
                  <span className="font-serif text-sm normal-case italic tracking-normal text-ink-3">
                    {inRegion.length}
                  </span>
                </h3>
                <ul className="mt-2 space-y-1.5 text-[0.95rem]">
                  {inRegion.map((c) => (
                    <li key={c.slug}>
                      <Link
                        href={`/courts/${c.slug}`}
                        className="hover:text-ribbon-ink hover:underline hover:underline-offset-4"
                      >
                        {c.place}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Section>

      <Section id="areas" title="Areas compared">
        <p className="max-w-3xl text-ink-2">
          Sorted by months of cases waiting: open cases needing a hearing, divided by the average number of new cases a
          month over the last year. Single Justice Procedure cases, decided on paper, are left out.
        </p>
        <p className="mt-6 flex items-baseline justify-between gap-4 bg-accent-soft px-3 py-2.5 font-semibold sm:hidden">
          <span>England and Wales</span>
          <span className="tabular">{nat.caseload.backlogMonths?.toFixed(1)} months</span>
        </p>
        <ol className="divide-y divide-rule border-b border-rule sm:hidden">
          {areas.map(([lja, a]) => {
            const first = courtsInArea(lja)[0];
            return (
              <li key={lja} className="flex items-baseline justify-between gap-4 py-3">
                <span>
                  <span className="font-medium">{a.name}</span>
                  <span className="mt-0.5 block text-sm text-ink-2 tabular">
                    {fmtInt(a.caseload.open)} open
                    {a.trials.listed >= 100 && ` · ${fmtPct(a.trials.ineffectiveRate)} trials not going ahead`}
                  </span>
                  <span className="mt-0.5 block text-sm">
                    {courtsInArea(lja).map((c, i) => (
                      <span key={c.slug}>
                        {i > 0 && ", "}
                        <Link href={`/courts/${c.slug}`} className="link">
                          {c.place}
                        </Link>
                      </span>
                    ))}
                    {!first && <span className="text-ink-3">No court listed</span>}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-serif text-xl font-semibold tabular">
                    {a.caseload.backlogMonths?.toFixed(1) ?? "–"}
                  </span>
                  <span className="block text-xs text-ink-3">months</span>
                </span>
              </li>
            );
          })}
        </ol>
        <div className="mt-6 hidden overflow-x-auto rounded-lg border border-rule bg-surface sm:block">
          <table className="w-full border-collapse text-sm tabular">
            <thead>
              <tr className="text-left text-ink-2">
                <th className="border-b border-rule px-3 py-2 font-medium">Area</th>
                <th className="border-b border-rule px-3 py-2 font-medium">Courts</th>
                <th className={th}>Open cases</th>
                <th className={th}>Months waiting</th>
                <th className={th}>Trials not going ahead</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-accent-soft font-semibold">
                <td className="border-b border-rule px-3 py-2">England and Wales</td>
                <td className="border-b border-rule px-3 py-2" />
                <td className={td}>{fmtInt(nat.caseload.open)}</td>
                <td className={td}>{nat.caseload.backlogMonths?.toFixed(1)}</td>
                <td className={td}>{fmtPct(nat.trials.ineffectiveRate)}</td>
              </tr>
              {areas.map(([lja, a]) => (
                <tr key={lja}>
                  <td className="border-b border-rule px-3 py-2">{a.name}</td>
                  <td className="border-b border-rule px-3 py-2 font-sans">
                    {courtsInArea(lja).map((c, i) => (
                      <span key={c.slug}>
                        {i > 0 && ", "}
                        <Link href={`/courts/${c.slug}`} className="link">
                          {c.place}
                        </Link>
                      </span>
                    ))}
                  </td>
                  <td className={td}>{fmtInt(a.caseload.open)}</td>
                  <td className={td}>{a.caseload.backlogMonths?.toFixed(1) ?? "–"}</td>
                  <td className={td}>{a.trials.listed >= 100 ? fmtPct(a.trials.ineffectiveRate) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-ink-3">
          &ldquo;–&rdquo; for trials means fewer than 100 trials were listed in the period, too few for a reliable rate.
        </p>
      </Section>
    </div>
  );
}
