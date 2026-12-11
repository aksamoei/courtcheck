import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "@/components/search";
import { Section } from "@/components/ui";
import { REGIONS, getCourts, getOpenCourts, national, shortName } from "@/lib/courts";
import { SITE, fmtInt, fmtPct, quarterEnd } from "@/lib/format";
import { getCountyCourts } from "@/lib/county";
import { family } from "@/lib/family";
import { getMagsCourts } from "@/lib/magistrates";
import { searchItems } from "@/lib/search-items";
import { fmtTerm, getOffence, getOffences, sentencing } from "@/lib/sentencing";
import { pageMeta } from "@/lib/seo";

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

export const metadata: Metadata = pageMeta({
  title: `${SITE.name}: how busy is your court?`,
  description: SITE.tagline,
  path: "/",
  absolute: true,
});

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
      {/* Hero: the real national backlog rises behind the headline. */}
      <section className="relative overflow-hidden border-b border-rule">
        <BacklogCurve />
        <div className="relative mx-auto grid max-w-5xl items-center gap-12 px-4 pb-16 pt-12 md:grid-cols-[7fr_5fr] md:pt-16">
          <div>
            <p className="eyebrow">Crown Courts and sentencing · England and Wales</p>
            <h1 className="mt-4 font-serif text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">
              How long will your case <em className="font-normal text-ribbon-ink">really</em> take?
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-2">
              Backlogs, trial delays and sentences for every Crown Court, from the official statistics.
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
                <p className="eyebrow">Latest figures</p>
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
            <div className="rounded-lg border border-rule bg-surface px-5 pb-1.5 pt-4 shadow-soft">
              <p className="text-sm text-ink-2">Months of cases waiting, {quarterEnd(national.asOf)}</p>
              <Ledger
                rows={byBacklog.slice(0, 6).map((c) => ({
                  href: `/courts/${c.slug}`,
                  name: shortName(c.name),
                  value: c.caseload.backlogMonths!.toFixed(1),
                  unit: "months",
                }))}
              />
            </div>
          </Section>
          <Section title="Trials not going ahead">
            <div className="rounded-lg border border-rule bg-surface px-5 pb-1.5 pt-4 shadow-soft">
              <p className="text-sm text-ink-2">Share of listed trials that couldn’t start, {national.trials.period}</p>
              <Ledger
                rows={byIneffective.slice(0, 6).map((c) => ({
                  href: `/courts/${c.slug}`,
                  name: shortName(c.name),
                  value: fmtPct(c.trials.ineffectiveRate),
                }))}
              />
            </div>
          </Section>
        </div>
        <p className="mt-6">
          <Link href="/crown-courts" className="link">
            Compare all {courts.length} Crown Courts
          </Link>
        </p>
      </div>

      <div className="mt-16 border-y border-rule bg-paper-2 pb-14 dark:bg-[#111216]">
        <div className="mx-auto max-w-5xl px-4">
          <Section title="What sentences do people get?">
            <p className="max-w-2xl text-ink-2">
              Every person sentenced in England and Wales, {sentencing.latestLabel}: who went to prison, for how long,
              and how much the fines were.
            </p>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {POPULAR.map((slug) => getOffence(slug))
                .filter((o) => o != null)
                .map((o) => {
                  const r = o.latest.custodyRate ?? 0;
                  return (
                    <li
                      key={o.slug}
                      className="rounded-lg border border-rule bg-surface shadow-soft transition-shadow hover:shadow-md"
                    >
                      <Link href={`/sentencing/${o.slug}`} className="group block h-full p-4">
                        <span className="font-serif text-xl font-semibold group-hover:underline group-hover:decoration-ribbon group-hover:underline-offset-4">
                          {o.name}
                        </span>
                        <span className="mt-1 flex items-baseline gap-2">
                          <span className="font-serif text-3xl font-medium tabular">
                            {fmtPct(r, r > 0 && r < 0.01 ? 1 : 0)}
                          </span>
                          <span className="text-sm text-ink-2">sent straight to prison</span>
                        </span>
                        <span aria-hidden className="mt-3 block h-1.5 overflow-hidden rounded-full bg-rule/70">
                          <span
                            className="block h-full rounded-full bg-ribbon"
                            style={{ width: `${Math.max(r * 100, 1)}%` }}
                          />
                        </span>
                        <span className="mt-2 block text-sm text-ink-3 tabular">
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
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4">
        <Section title="Find your court">
          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {REGIONS.map((region) => (
              <div key={region}>
                <h3 className="eyebrow flex items-baseline justify-between border-b-2 border-ink pb-2">
                  {region}
                  <span className="font-serif text-sm normal-case italic tracking-normal text-ink-3">
                    {courts.filter((c) => c.region === region).length}
                  </span>
                </h3>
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
          <h3 className="eyebrow mt-12">Other courts</h3>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {[
              {
                href: "/magistrates-courts",
                figure: fmtInt(getMagsCourts().length),
                title: "Magistrates’ courts",
                text: "Where almost every criminal case starts.",
              },
              {
                href: "/county-courts",
                figure: fmtInt(getCountyCourts().length),
                title: "County courts",
                text: "Civil claims, possession cases and waiting times.",
              },
              {
                href: "/family-courts",
                figure: fmtInt(Object.keys(family.areas).length),
                title: "Family court areas",
                text: "How long cases about children take.",
              },
            ].map((x) => (
              <li key={x.href}>
                <Link
                  href={x.href}
                  className="group flex h-full flex-col rounded-lg border border-rule bg-surface p-4 transition-colors hover:border-ink"
                >
                  <span className="font-serif text-[2.2rem] font-medium leading-none tracking-tight tabular">
                    {x.figure}
                  </span>
                  <span className="mt-3 flex items-baseline justify-between gap-2 font-semibold">
                    {x.title}
                    <span aria-hidden className="text-ribbon-ink transition-transform group-hover:translate-x-1">
                      →
                    </span>
                  </span>
                  <span className="mt-1 text-sm text-ink-2">{x.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>
    </>
  );
}

/** Every court's open caseload added up by quarter, drawn as a faint curve behind the hero. */
function BacklogCurve() {
  const totals = new Map<string, number>();
  for (const c of getCourts()) for (const p of c.caseload.series) totals.set(p.q, (totals.get(p.q) ?? 0) + p.open);
  const pts = [...totals.entries()].sort(([a], [b]) => a.localeCompare(b));
  if (pts.length < 2) return null;
  const vals = pts.map(([, v]) => v);
  const lo = Math.min(...vals) * 0.85;
  const hi = Math.max(...vals);
  const W = 1000;
  const H = 300;
  const xy = vals.map((v, i) => [(i / (vals.length - 1)) * W, H - ((v - lo) / (hi - lo)) * H * 0.8] as const);
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
  const rise = vals[vals.length - 1] / vals[0] - 1;
  const first = pts[0][0].slice(0, 4);
  const last = pts[pts.length - 1][0].slice(0, 4);
  return (
    <>
      <svg
        aria-hidden
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[78%] w-full"
      >
        <defs>
          <linearGradient id="hero-fade" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--ribbon)" stopOpacity="0" />
            <stop offset="0.35" stopColor="var(--ribbon)" stopOpacity="0.05" />
            <stop offset="1" stopColor="var(--ribbon)" stopOpacity="0.11" />
          </linearGradient>
          <linearGradient id="hero-line" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor="var(--ribbon)" stopOpacity="0.05" />
            <stop offset="1" stopColor="var(--ribbon)" stopOpacity="0.55" />
          </linearGradient>
        </defs>
        <path d={`${line}L${W},${H}L0,${H}Z`} fill="url(#hero-fade)" />
        <path
          d={line}
          fill="none"
          stroke="url(#hero-line)"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="pointer-events-none absolute inset-x-0 bottom-3">
        <p className="mx-auto max-w-5xl px-4 text-right text-[0.6875rem] font-medium uppercase tracking-[0.12em] text-ribbon-ink">
          Cases waiting, {first} to {last}: up {Math.round(rise * 100)}%
        </p>
      </div>
    </>
  );
}
