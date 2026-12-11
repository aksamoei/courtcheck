import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/ui";
import { county, countyNational, getCountyCourts } from "@/lib/county";
import { fmtInt } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "County courts in England and Wales: how long claims take",
  description:
    "Every county court in England and Wales, with address and opening times, how long small claims and trials take to reach a hearing, and possession claims.",
  path: "/county-courts",
});

const wk = (n: number | undefined) => (n == null ? "–" : Math.round(n).toString());

export default function CountyCourts() {
  const nat = countyNational;
  const courts = getCountyCourts();
  const letters = [...new Set(courts.map((c) => c.place[0].toUpperCase()))].sort();
  const ranked = [...courts].sort((a, b) => (b.smallClaims?.weeks ?? -1) - (a.smallClaims?.weeks ?? -1));
  const th = "border-b border-rule px-3 py-2 text-right font-medium";
  const td = "border-b border-rule px-3 py-2 text-right";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">County courts</h1>
      <p className="mt-3 max-w-3xl text-ink-2">
        County courts hear civil claims: money owed, compensation, and landlords or lenders asking for a home back. Find
        your court for its address and opening times, and see how long claims there take to reach a hearing. Figures
        cover {county.period}. Source:{" "}
        <a className="link" href={county.source.url}>
          Ministry of Justice
        </a>
        .
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <div className="border-t-2 border-ink pt-3">
          <div className="text-sm font-medium text-ink-2">Small claims: claim to hearing</div>
          <div className="mt-1 font-serif text-[2.6rem] font-medium leading-none tracking-tight tabular">
            {wk(nat.smallClaims.weeks)} weeks
          </div>
          <div className="mt-2 text-sm text-ink-2">Average, England and Wales</div>
        </div>
        <div className="border-t-2 border-ink pt-3">
          <div className="text-sm font-medium text-ink-2">Fast, multi and intermediate track: claim to trial</div>
          <div className="mt-1 font-serif text-[2.6rem] font-medium leading-none tracking-tight tabular">
            {wk(nat.trials.weeks)} weeks
          </div>
          <div className="mt-2 text-sm text-ink-2">Average, England and Wales</div>
        </div>
        <div className="border-t-2 border-ink pt-3">
          <div className="text-sm font-medium text-ink-2">Possession claims in a year</div>
          <div className="mt-1 font-serif text-[2.6rem] font-medium leading-none tracking-tight tabular">
            {fmtInt(nat.possession.claimsTotal12m)}
          </div>
          <div className="mt-2 text-sm text-ink-2">
            {fmtInt(nat.possession.repossessionsTotal12m)} repossessions by county court bailiffs
          </div>
        </div>
      </div>

      <Section title="Find your court">
        <div className="columns-2 gap-x-8 sm:columns-3 lg:columns-4">
          {letters.map((letter) => (
            <div key={letter} className="mb-6 break-inside-avoid">
              <h3 className="eyebrow border-b-2 border-ink pb-2">{letter}</h3>
              <ul className="mt-2 space-y-1.5 text-[0.95rem]">
                {courts
                  .filter((c) => c.place[0].toUpperCase() === letter)
                  .map((c) => (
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
          ))}
        </div>
      </Section>

      <Section id="compared" title="Courts compared">
        <p className="max-w-3xl text-ink-2">
          Sorted by the average time from issuing a small claim to its hearing, over {county.period}. Small claims are
          most claims worth up to £10,000; fast, multi and intermediate track claims are larger or more complex.
        </p>
        <p className="mt-6 flex items-baseline justify-between gap-4 bg-accent-soft px-3 py-2.5 font-semibold sm:hidden">
          <span>England and Wales</span>
          <span className="tabular">{wk(nat.smallClaims.weeks)} weeks</span>
        </p>
        <ol className="divide-y divide-rule border-b border-rule sm:hidden">
          {ranked.map((c) => (
            <li key={c.slug} className="flex items-baseline justify-between gap-4 py-3">
              <span>
                <Link href={`/courts/${c.slug}`} className="link font-medium">
                  {c.name}
                </Link>
                <span className="mt-0.5 block text-sm text-ink-2 tabular">
                  {c.trials ? `Trials ${wk(c.trials.weeks)} weeks · ` : ""}
                  {fmtInt(c.possession.claimsTotal12m)} possession claims
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="font-serif text-xl font-semibold tabular">{wk(c.smallClaims?.weeks)}</span>
                <span className="block text-xs text-ink-3">weeks</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 hidden overflow-x-auto rounded-lg border border-rule bg-surface sm:block">
          <table className="w-full border-collapse text-sm tabular">
            <thead>
              <tr className="text-left text-ink-2">
                <th className="border-b border-rule px-3 py-2 font-medium">Court</th>
                <th className={th}>Small claims (weeks)</th>
                <th className={th}>Trials (weeks)</th>
                <th className={th}>Possession claims</th>
                <th className={th}>Bailiff repossessions</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-accent-soft font-semibold">
                <td className="border-b border-rule px-3 py-2">England and Wales</td>
                <td className={td}>{wk(nat.smallClaims.weeks)}</td>
                <td className={td}>{wk(nat.trials.weeks)}</td>
                <td className={td}>{fmtInt(nat.possession.claimsTotal12m)}</td>
                <td className={td}>{fmtInt(nat.possession.repossessionsTotal12m)}</td>
              </tr>
              {ranked.map((c) => (
                <tr key={c.slug}>
                  <td className="border-b border-rule px-3 py-2 font-sans">
                    <Link href={`/courts/${c.slug}`} className="link">
                      {c.name}
                    </Link>
                  </td>
                  <td className={td}>{wk(c.smallClaims?.weeks)}</td>
                  <td className={td}>{wk(c.trials?.weeks)}</td>
                  <td className={td}>{fmtInt(c.possession.claimsTotal12m)}</td>
                  <td className={td}>{fmtInt(c.possession.repossessionsTotal12m)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-ink-3">
          &ldquo;–&rdquo; means fewer than {county.minimums.smallClaims} small claims hearings, or{" "}
          {county.minimums.trials} trials, in the year: too few for a reliable average. National totals include claims
          handled by central processing centres.
        </p>
      </Section>
    </div>
  );
}
