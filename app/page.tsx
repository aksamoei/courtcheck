import Link from "next/link";
import { StatTile } from "@/components/ui";
import { REGIONS, getCourts, national } from "@/lib/courts";
import { SITE, fmtInt, fmtPct, quarterEnd } from "@/lib/format";
import { getOffence, sentencing } from "@/lib/sentencing";

const POPULAR = ["speeding", "drink-driving", "shoplifting", "common-assault", "actual-bodily-harm", "possession-of-a-knife"];

export default function Home() {
  const courts = getCourts();
  const byBacklog = [...courts]
    .filter((c) => c.caseload.backlogMonths != null)
    .sort((a, b) => b.caseload.backlogMonths! - a.caseload.backlogMonths!);
  const byIneffective = [...courts]
    .filter((c) => c.trials.ineffectiveRank != null)
    .sort((a, b) => a.trials.ineffectiveRank! - b.trials.ineffectiveRank!);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="max-w-3xl font-serif text-4xl font-semibold tracking-tight sm:text-5xl">
        How long will your case take? Check your Crown Court.
      </h1>
      <p className="mt-4 max-w-2xl text-lg text-ink-2">{SITE.tagline}</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Cases waiting in the Crown Court"
          value={fmtInt(national.open)}
          note={`England and Wales, ${quarterEnd(national.asOf)}`}
        />
        <StatTile
          label="Months of cases waiting"
          value={national.backlogMonths.toFixed(1)}
          note="Open cases ÷ average new cases a month"
        />
        <StatTile
          label="Trials that didn't go ahead"
          value={fmtPct(national.trials.ineffectiveRate)}
          note={national.trials.period}
        />
      </div>

      <div className="mt-12 grid gap-8 md:grid-cols-2">
        <section>
          <h2 className="font-serif text-2xl font-semibold">Longest queues</h2>
          <ol className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
            {byBacklog.slice(0, 6).map((c, i) => (
              <li key={c.slug} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <Link href={`/courts/${c.slug}`} className="hover:underline">
                  <span className="mr-2 text-ink-3 tabular">{i + 1}</span>
                  {c.name}
                </Link>
                <span className="tabular font-semibold">{c.caseload.backlogMonths!.toFixed(1)} months</span>
              </li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className="font-serif text-2xl font-semibold">Most trials not going ahead</h2>
          <ol className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
            {byIneffective.slice(0, 6).map((c, i) => (
              <li key={c.slug} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <Link href={`/courts/${c.slug}`} className="hover:underline">
                  <span className="mr-2 text-ink-3 tabular">{i + 1}</span>
                  {c.name}
                </Link>
                <span className="tabular font-semibold">{fmtPct(c.trials.ineffectiveRate)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="mt-12">
        <h2 className="font-serif text-2xl font-semibold">What sentences do people get?</h2>
        <p className="mt-2 max-w-2xl text-ink-2">
          Official figures for every person sentenced in England and Wales, {sentencing.latestLabel}.{" "}
          <Link href="/sentencing" className="link">
            All offences
          </Link>
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {POPULAR.map((slug) => getOffence(slug))
            .filter((o) => o != null)
            .map((o) => (
              <li key={o.slug} className="rounded-lg border border-rule bg-surface p-3 text-sm">
                <Link href={`/sentencing/${o.slug}`} className="font-medium hover:underline">
                  {o.name}
                </Link>
                <div className="mt-1 text-ink-2 tabular">
                  {fmtInt(o.latest.sentenced)} sentenced · {fmtPct(o.latest.custodyRate, (o.latest.custodyRate ?? 0) > 0 && (o.latest.custodyRate ?? 0) < 0.01 ? 1 : 0)} to
                  prison
                </div>
              </li>
            ))}
        </ul>
      </section>

      <section className="mt-12">
        <h2 className="font-serif text-2xl font-semibold">Find your court</h2>
        <div className="mt-4 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {REGIONS.map((region) => (
            <div key={region}>
              <h3 className="font-semibold">{region}</h3>
              <ul className="mt-2 space-y-1 text-sm">
                {courts
                  .filter((c) => c.region === region)
                  .map((c) => (
                    <li key={c.slug}>
                      <Link href={`/courts/${c.slug}`} className="link">
                        {c.name}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
