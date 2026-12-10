import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "@/components/search";
import { Section } from "@/components/ui";
import { REGIONS, getOpenCourts, national, shortName } from "@/lib/courts";
import { fmtInt, fmtPct, quarterEnd } from "@/lib/format";
import { searchItems } from "@/lib/search-items";
import { fmtTerm, getOffence, getOffences, sentencing } from "@/lib/sentencing";

const POPULAR = [
  "speeding",
  "drink-driving",
  "shoplifting",
  "common-assault",
  "actual-bodily-harm",
  "possession-of-a-knife",
];

function Ledger({ rows }: { rows: { href: string; name: string; value: string; unit?: string }[] }) {
  return (
    <ol className="mt-4">
      {rows.map((r, i) => (
        <li key={r.href} className="border-b border-rule last:border-b-0">
          <Link href={r.href} className="group flex items-baseline gap-3 py-2.5">
            <span className="w-5 shrink-0 font-serif text-lg italic text-ink-3 tabular">{i + 1}</span>
            <span className="group-hover:underline group-hover:decoration-ribbon group-hover:underline-offset-4">
              {r.name}
            </span>
            <span aria-hidden className="leader" />
            <span className="whitespace-nowrap font-serif text-lg font-semibold tabular">
              {r.value}
              {r.unit && <span className="ml-1 font-sans text-xs font-normal text-ink-3">{r.unit}</span>}
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function Home() {
  const courts = getOpenCourts();
  const byBacklog = [...courts]
    .filter((c) => c.caseload.backlogMonths != null)
    .sort((a, b) => b.caseload.backlogMonths! - a.caseload.backlogMonths!);
  const byIneffective = [...courts]
    .filter((c) => c.trials.ineffectiveRank != null)
    .sort((a, b) => a.trials.ineffectiveRank! - b.trials.ineffectiveRank!);
  const nat = sentencing.national[sentencing.national.length - 1];

  const items = searchItems();

  return (
    <>
      {/* Hero: ruled like a legal pad, with the docket slip alongside. */}
      <section
        className="border-b border-rule"
        style={{
          backgroundImage:
            "repeating-linear-gradient(to bottom, transparent 0 2.4rem, var(--grid) 2.4rem calc(2.4rem + 1px))",
        }}
      >
        <div className="mx-auto grid max-w-5xl items-center gap-12 px-4 pb-14 pt-12 md:grid-cols-[7fr_5fr] md:pt-16">
          <div>
            <p className="eyebrow">Crown Courts and sentencing · England and Wales</p>
            <h1 className="mt-4 font-serif text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">
              How long will your case <em className="font-normal text-ribbon-ink">really</em> take?
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-2">
              Backlogs, trial delays and sentences for every Crown Court, from the official statistics, in plain
              English.
            </p>
            <div className="mt-8 max-w-xl">
              <Search items={items} placeholder="Court, town or offence" />
            </div>
            <p className="mt-4 text-sm text-ink-2">
              Try{" "}
              {[
                ["Snaresbrook", "/courts/snaresbrook-crown-court"],
                ["Leeds", "/courts/leeds-crown-court"],
                ["Drink driving", "/sentencing/drink-driving"],
              ].map(([label, href], i) => (
                <span key={href}>
                  {i > 0 && ", "}
                  <Link href={href} className="link">
                    {label}
                  </Link>
                </span>
              ))}
            </p>
          </div>

          <aside aria-label="Headline figures" className="relative md:rotate-[1.2deg]">
            <div className="relative overflow-hidden rounded-sm border-2 border-ink bg-surface shadow-[6px_6px_0_var(--ink)]">
              {/* the ribbon */}
              <div aria-hidden className="absolute -right-10 top-5 w-40 rotate-45 bg-ribbon py-1" />
              <div className="border-b-2 border-ink px-5 py-3">
                <p className="eyebrow">The docket</p>
                <p className="font-serif text-lg">England and Wales, {quarterEnd(national.asOf)}</p>
              </div>
              <dl className="divide-y divide-rule px-5">
                {[
                  ["Cases waiting in the Crown Court", fmtInt(national.open)],
                  ["Months of cases in the queue", national.backlogMonths.toFixed(1)],
                  ["Trials that didn’t go ahead", fmtPct(national.trials.ineffectiveRate)],
                  ["Average prison sentence", fmtTerm(nat.avgCustodyMonths)],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-baseline gap-3 py-3">
                    <dt className="text-sm text-ink-2">{k}</dt>
                    <span aria-hidden className="leader" />
                    <dd className="whitespace-nowrap font-serif text-2xl font-semibold tabular">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </aside>
        </div>
      </section>

      <div className="mx-auto max-w-5xl px-4">
        <div className="grid gap-x-12 md:grid-cols-2">
          <Section title="Longest queues">
            <p className="text-sm text-ink-2">Months of cases waiting, {quarterEnd(national.asOf)}</p>
            <Ledger
              rows={byBacklog.slice(0, 6).map((c) => ({
                href: `/courts/${c.slug}`,
                name: c.name,
                value: c.caseload.backlogMonths!.toFixed(1),
                unit: "months",
              }))}
            />
          </Section>
          <Section title="Trials not going ahead">
            <p className="text-sm text-ink-2">Share of listed trials that couldn’t start, {national.trials.period}</p>
            <Ledger
              rows={byIneffective.slice(0, 6).map((c) => ({
                href: `/courts/${c.slug}`,
                name: c.name,
                value: fmtPct(c.trials.ineffectiveRate),
              }))}
            />
          </Section>
        </div>
        <p className="mt-6">
          <Link href="/crown-courts" className="link">
            Compare all {courts.length} Crown Courts
          </Link>
        </p>

        <Section title="What sentences do people get?">
          <p className="max-w-2xl text-ink-2">
            Every person sentenced in England and Wales, {sentencing.latestLabel}: who went to prison, for how long, and
            how much the fines were.
          </p>
          <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {POPULAR.map((slug) => getOffence(slug))
              .filter((o) => o != null)
              .map((o) => {
                const r = o.latest.custodyRate ?? 0;
                return (
                  <li key={o.slug} className="border-t-2 border-ink pt-3">
                    <Link href={`/sentencing/${o.slug}`} className="group block">
                      <span className="font-serif text-xl font-semibold group-hover:underline group-hover:decoration-ribbon group-hover:underline-offset-4">
                        {o.name}
                      </span>
                      <span className="mt-1 flex items-baseline gap-2">
                        <span className="font-serif text-3xl font-medium tabular">
                          {fmtPct(r, r > 0 && r < 0.01 ? 1 : 0)}
                        </span>
                        <span className="text-sm text-ink-2">sent straight to prison</span>
                      </span>
                      <span className="mt-1 block text-sm text-ink-3 tabular">
                        {fmtInt(o.latest.sentenced)} people sentenced
                      </span>
                    </Link>
                  </li>
                );
              })}
          </ul>
          <p className="mt-6">
            <Link href="/sentencing" className="link">
              All {getOffences().length} offences
            </Link>
          </p>
        </Section>

        <Section title="Find your court">
          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {REGIONS.map((region) => (
              <div key={region}>
                <h3 className="eyebrow border-b border-rule pb-2">{region}</h3>
                <ul className="mt-2 space-y-1.5 text-[0.95rem]">
                  {courts
                    .filter((c) => c.region === region)
                    .map((c) => (
                      <li key={c.slug}>
                        <Link
                          href={`/courts/${c.slug}`}
                          className="hover:text-ribbon-ink hover:underline hover:underline-offset-4"
                        >
                          {shortName(c.name)}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </>
  );
}
