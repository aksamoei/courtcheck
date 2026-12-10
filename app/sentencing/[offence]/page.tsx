import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ColumnChart, LineChart } from "@/components/charts";
import { BarList, Breadcrumbs, DataTable, Figure, Section, StatTile } from "@/components/ui";
import { SITE, fmtInt, fmtPct, jsonLd } from "@/lib/format";
import { getOpenCourts, shortName } from "@/lib/courts";
import { GuidelineSection } from "@/components/guideline";
import { explainMaximum, getGuideline, type Guideline } from "@/lib/guidelines";
import { fmtGbp, fmtTerm, getOffence, getOffences, pfaForLcjb, sentencing, type Offence } from "@/lib/sentencing";
import { fitDescription, pageMeta } from "@/lib/seo";

const MIN_PART = 20; // fewer cases than this in a sub-group: don’t break it down

export function generateStaticParams() {
  return getOffences().map((o) => ({ offence: o.slug }));
}

function lower(name: string) {
  // "Drink driving" -> "drink driving", but keep acronyms like "GBH" / "TV" / "(ABH)"
  return name.replace(/^([A-Z])([a-z])/, (_, a: string, b: string) => a.toLowerCase() + b);
}

const AS_NOUN: Record<string, string> = {
  custody: "immediate prison (custody)",
  suspended: "a suspended sentence",
  community: "a community sentence",
  fine: "a fine",
  compensation: "a compensation order",
  conditional: "a conditional discharge",
  absolute: "an absolute discharge",
  other: "another outcome, such as a hospital order or being bound over",
};

function counts(o: Offence) {
  const by = Object.fromEntries(o.latest.outcomes.map((x) => [x.key, x.count])) as Record<string, number>;
  const top = [...o.latest.outcomes].sort((a, b) => b.count - a.count)[0];
  return { by, top, custody: by.custody ?? 0, fines: by.fine ?? 0 };
}

export async function generateMetadata({ params }: PageProps<"/sentencing/[offence]">): Promise<Metadata> {
  const { offence } = await params;
  const o = getOffence(offence);
  if (!o) return {};
  const { custody } = counts(o);
  const l = o.latest;
  const g = getGuideline(o.slug);
  // Long names lose a trailing gloss such as "(cards and online banking)" so the title fits in results.
  const suffix = g ? ": sentencing guidelines" : ": sentences and prison rates";
  const name = (o.name + suffix).length > 65 ? o.name.replace(/ \([^)]*\)$/, "") : o.name;
  const prison =
    l.custodyRate != null &&
    `${fmtPct(l.custodyRate, l.custodyRate < 0.01 ? 1 : 0)} went straight to prison${
      custody >= MIN_PART && l.avgCustodyMonths != null ? `, for ${fmtTerm(l.avgCustodyMonths)} on average` : ""
    }.`;
  return pageMeta({
    title: `${name}${suffix}`,
    description: fitDescription(
      `${fmtInt(l.sentenced)} people were sentenced for ${lower(name)} in the year to ${sentencing.latestLabel.split(" to ")[1]}.`,
      prison,
      l.avgFine != null && `Average fine ${fmtGbp(l.avgFine)}.`,
      g?.source === "Sentencing Council" && `Guideline range: ${lower(g.offenceRange)}.`,
      "Official figures by police area.",
    ),
    path: `/sentencing/${o.slug}`,
    siteImage: false,
  });
}

function headline(o: Offence): string {
  const l = o.latest;
  const { by, top, custody } = counts(o);
  const share = (n: number) => fmtPct(n / l.sentenced, n > 0 && n / l.sentenced < 0.01 ? 1 : 0);
  const parts = [
    `In the year from ${sentencing.latestLabel}, ${fmtInt(l.sentenced)} people were sentenced for ${lower(o.name)} in England and Wales.`,
  ];
  if (top.key === "custody") {
    parts.push(
      `${custody / l.sentenced >= 0.5 ? "Most" : "The largest group"} (${share(custody)}) were sent straight to prison${l.avgCustodyMonths != null ? `, for an average of ${fmtTerm(l.avgCustodyMonths)}` : ""}.`,
    );
  } else {
    parts.push(`The most common sentence was ${AS_NOUN[top.key]} (${share(top.count)}).`);
    if (custody > 0)
      parts.push(
        `${share(custody)} were sent straight to prison${by.suspended ? ` and ${share(by.suspended)} got a suspended sentence` : ""}.`,
      );
  }
  return parts.join(" ");
}

function faqs(o: Offence, g?: Guideline) {
  const l = o.latest;
  const { by, top, custody, fines } = counts(o);
  const name = lower(o.name);
  const share = (n: number) => fmtPct(n / l.sentenced, n > 0 && n / l.sentenced < 0.01 ? 1 : 0);
  const list: { q: string; a: string }[] = [];

  const others = l.outcomes.filter((x) => x.key !== top.key && x.count / l.sentenced >= 0.05);
  list.push({
    q: `What is the usual sentence for ${name}?`,
    a: `Of the ${fmtInt(l.sentenced)} people sentenced for ${name} in England and Wales from ${sentencing.latestLabel}, the most common outcome was ${AS_NOUN[top.key]} (${share(top.count)}).${
      others.length
        ? ` Other common outcomes: ${others.map((x) => `${AS_NOUN[x.key]} (${share(x.count)})`).join(", ")}.`
        : ""
    }`,
  });
  list.push({
    q: `Do you go to prison for ${name}?`,
    a:
      custody === 0
        ? `No one sentenced for ${name} in this period received immediate custody.`
        : `${share(custody)} of people sentenced for ${name} received immediate custody${
            custody >= MIN_PART && l.avgCustodyMonths != null
              ? `, with an average sentence of ${fmtTerm(l.avgCustodyMonths)}. That is the length the court gave, not the time spent in prison, which is usually shorter because of release on licence`
              : ""
          }.${
            custody >= MIN_PART && l.avgCustodyMonths == null
              ? " Most prison sentences for this offence are life sentences, which are not included in average lengths."
              : ""
          }${by.suspended ? ` A further ${share(by.suspended)} received a suspended sentence, which means prison only if they reoffend or break its conditions.` : ""}`,
  });
  if (fines >= MIN_PART && l.avgFine != null)
    list.push({
      q: `What is the average fine for ${name}?`,
      a: `The average fine was ${fmtGbp(l.avgFine)}, across the ${fmtInt(fines)} people fined for ${name} (${share(fines)} of those sentenced). Fines are based on the offence’s seriousness and the offender’s income, and court costs and a victim surcharge are usually added.`,
    });
  if (l.disqualified != null && l.pointsOnly != null && l.disqualified + l.pointsOnly > 0)
    list.push({
      q: `Will I be banned from driving for ${name}?`,
      a: `${share(l.disqualified)} of people sentenced for ${name} were disqualified from driving, either directly or by reaching 12 points, and ${share(l.pointsOnly)} had points added to their licence without a ban.`,
    });
  const rated = o.areas.filter((a) => a.custodyRate != null && a.sentenced >= sentencing.minArea);
  if (rated.length >= 10 && custody >= MIN_PART) {
    const sorted = [...rated].sort((a, b) => b.custodyRate! - a.custodyRate!);
    const hi = sorted[0];
    const lo = sorted[sorted.length - 1];
    list.push({
      q: `Do sentences for ${name} vary by area?`,
      a: `Yes, though some of the difference reflects the mix of cases. Among police force areas with at least ${sentencing.minArea} people sentenced, the share sent to prison ranged from ${fmtPct(lo.custodyRate)} in ${lo.name} to ${fmtPct(hi.custodyRate)} in ${hi.name}.`,
    });
  }
  if (g)
    list.push({
      q: `What is the maximum sentence for ${name}?`,
      a: `The maximum sentence for ${name} is ${lower(explainMaximum(g.maximum))}.${
        g.source === "Sentencing Council"
          ? ` The Sentencing Council guideline sets a range of ${lower(g.offenceRange)} for a single offence, before any reduction for a guilty plea.`
          : ` ${g.note ?? ""}`
      }`,
    });
  list.push({
    q: `How do courts decide the sentence for ${name}?`,
    a: `Courts in England and Wales must follow the Sentencing Council’s guidelines. These set out how to assess the harm caused and how blameworthy the offender was, then adjust for factors such as previous convictions and an early guilty plea. These figures show what happened across all cases, not what will happen in any one case. If you are facing a charge, get advice from a solicitor.`,
  });
  return list;
}

// SEO landing pages: prerender complete, visible HTML (see app/courts/[slug]/page.tsx).
export const instant = false;

export default async function OffencePage({ params }: PageProps<"/sentencing/[offence]">) {
  const { offence } = await params;
  const o = getOffence(offence);
  if (!o) notFound();

  const l = o.latest;
  const { by, custody, fines } = counts(o);
  const g = getGuideline(o.slug);
  const qa = faqs(o, g);
  const showCustody = custody >= MIN_PART;
  const lifeCount = l.custodyLengths.find((b) => b.label === "Life")?.count ?? 0;
  const mostlyLife = lifeCount > 0 && lifeCount >= l.custodyLengths.reduce((s, b) => s + b.count, 0) / 2;
  const showFines = fines >= MIN_PART;
  const motoring = l.disqualified != null && l.pointsOnly != null;
  const custodyShare = l.custodyRate ?? 0;
  const trendCustody = o.trend.filter((t) => t.custodyRate != null);
  const trendTerm = o.trend.filter((t) => t.avgCustodyMonths != null);
  const trendFine = o.trend.filter((t) => t.avgFine != null);
  const first = o.trend[0];
  const areas = [...o.areas].sort((a, b) => b.sentenced - a.sentenced);
  const courtsByArea = new Map<string, { slug: string; name: string }[]>();
  for (const c of getOpenCourts()) {
    const p = pfaForLcjb(c.lcjb);
    if (p) courtsByArea.set(p, [...(courtsByArea.get(p) ?? []), { slug: c.slug, name: shortName(c.name) }]);
  }
  const related = getOffences().filter((x) => x.group === o.group && x.slug !== o.slug);
  const url = `${SITE.url}/sentencing/${o.slug}`;
  const pctShort = (r: number | null) => fmtPct(r, r != null && r > 0 && r < 0.01 ? 1 : 0);

  const tiles: { label: string; value: string; note?: string }[] = [
    { label: "People sentenced", value: fmtInt(l.sentenced), note: sentencing.latestLabel },
  ];
  const prisonTile = {
    label: "Sent straight to prison",
    value: pctShort(l.custodyRate),
    note: by.suspended ? `Plus ${pctShort(by.suspended / l.sentenced)} suspended sentences` : undefined,
  };
  if (showCustody) {
    tiles.push(prisonTile);
    if (l.avgCustodyMonths != null)
      tiles.push({
        label: "Average prison sentence",
        value: fmtTerm(l.avgCustodyMonths),
        note: "Length given, not time served",
      });
    else if (mostlyLife)
      tiles.push({ label: "Usual prison sentence", value: "Life", note: "Life sentences aren’t included in averages" });
  }
  if (showFines)
    tiles.push({
      label: "Average fine",
      value: fmtGbp(l.avgFine),
      note: `${pctShort(fines / l.sentenced)} were fined`,
    });
  if (motoring)
    tiles.splice(showCustody ? 3 : tiles.length, 0, {
      label: "Banned from driving",
      value: pctShort(l.disqualified! / l.sentenced),
      note: `${pctShort(l.pointsOnly! / l.sentenced)} points only`,
    });
  if (!showCustody) tiles.push(prisonTile);
  if (first && first.year !== sentencing.latestYear && first.sentenced > 0)
    tiles.push({
      label: `People sentenced, ${first.year}`,
      value: fmtInt(first.sentenced),
      note: `${first.label}. ${l.sentenced >= first.sentenced ? "Up" : "Down"} ${fmtPct(Math.abs(l.sentenced - first.sentenced) / first.sentenced)} since.`,
    });

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: qa.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Sentencing", item: `${SITE.url}/sentencing` },
        { "@type": "ListItem", position: 2, name: o.name, item: url },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      name: `Sentences for ${lower(o.name)} in England and Wales`,
      description: `People sentenced for ${lower(o.name)}, by outcome, sentence length, fine and police force area, ${first?.label} to ${sentencing.latestLabel}.`,
      url,
      license: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
      isBasedOn: sentencing.source.url,
      creator: { "@type": "Organization", name: SITE.name, url: SITE.url },
      spatialCoverage: "England and Wales",
      temporalCoverage: `${(first?.year ?? sentencing.latestYear) - 1}-07/${sentencing.latestYear}-06`,
    },
  ];

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Breadcrumbs items={[{ href: "/sentencing", label: "Sentencing" }, { label: o.name }]} />

      <header className="mt-6">
        <p className="eyebrow">Sentencing · {o.group}</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
          {o.name}: what sentences do people get?
        </h1>
        <p className="mt-2 max-w-3xl text-ink-2">{o.about}</p>
        <p className="mt-6 max-w-3xl border-l-[3px] border-ribbon pl-4 font-serif text-2xl leading-snug">
          {headline(o)}
        </p>
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.slice(0, 4).map((t) => (
          <StatTile key={t.label} {...t} />
        ))}
      </div>

      <Section id="outcomes" title="What sentences people received">
        <p className="mb-4 max-w-3xl text-ink-2">
          The main sentence for each of the {fmtInt(l.sentenced)} people sentenced from {sentencing.latestLabel}. Where
          a court gives more than one, the most severe is counted.
        </p>
        <BarList items={l.outcomes} total={l.sentenced} />
      </Section>

      {showCustody && (
        <Section id="prison" title="How long prison sentences were">
          <p className="mb-4 max-w-3xl text-ink-2">
            Length of the {fmtInt(custody)} immediate prison sentences given. Most people serve part of the sentence in
            prison and the rest on licence in the community.
          </p>
          <BarList items={l.custodyLengths} total={l.custodyLengths.reduce((s, b) => s + b.count, 0)} />
        </Section>
      )}

      {showFines && (
        <Section id="fines" title="How much people were fined">
          <p className="mb-4 max-w-3xl text-ink-2">
            Fine amounts for the {fmtInt(fines)} people whose main sentence was a fine, where the amount was recorded.
          </p>
          <BarList items={l.fineAmounts} total={l.fineAmounts.reduce((s, b) => s + b.count, 0)} />
        </Section>
      )}

      {motoring && l.banLengths && l.disqualified! >= MIN_PART && (
        <Section id="bans" title="Driving bans">
          <p className="mb-4 max-w-3xl text-ink-2">
            {fmtInt(l.disqualified!)} people ({pctShort(l.disqualified! / l.sentenced)}) were disqualified from driving
            and {fmtInt(l.pointsOnly!)} ({pctShort(l.pointsOnly! / l.sentenced)}) had points added without a ban. Length
            of bans where recorded:
          </p>
          <BarList items={l.banLengths} total={l.banLengths.reduce((s, b) => s + b.count, 0)} />
        </Section>
      )}

      {g && (
        <Section
          id="guideline"
          title={g.source === "Sentencing Council" ? "What the sentencing guideline says" : "What the law says"}
        >
          <GuidelineSection
            g={g}
            name={lower(o.name)}
            inPractice={
              <>
                In practice, from {sentencing.latestLabel},{" "}
                {custody > 0 ? (
                  <>
                    {pctShort(l.custodyRate)} of people sentenced were sent straight to prison
                    {showCustody && l.avgCustodyMonths != null
                      ? `, for an average of ${fmtTerm(l.avgCustodyMonths)}`
                      : ""}
                    {by.suspended ? `, and ${pctShort(by.suspended / l.sentenced)} got a suspended sentence` : ""}.
                  </>
                ) : (
                  <>no one sentenced received immediate prison.</>
                )}
                {showFines && l.avgFine != null ? ` The average fine was ${fmtGbp(l.avgFine)}.` : ""}
              </>
            }
          />
        </Section>
      )}

      <Section id="trend" title="How sentencing has changed">
        <div className="grid gap-6 lg:grid-cols-2">
          {custodyShare > 0 && trendCustody.length > 1 && (
            <Figure
              title="Share sent straight to prison"
              table={
                <DataTable
                  caption="Immediate custody rate by year"
                  head={["Year", "Sentenced", "Sent to prison"]}
                  rows={trendCustody.map((t) => [t.label, t.sentenced, pctShort(t.custodyRate)])}
                />
              }
            >
              <LineChart
                title={`Share of people sentenced for ${lower(o.name)} who were sent straight to prison, by year ending June`}
                format="pct"
                points={trendCustody.map((t) => ({ label: String(t.year), value: t.custodyRate! }))}
              />
            </Figure>
          )}
          {showCustody && trendTerm.length > 1 ? (
            <Figure
              title="Average prison sentence"
              note="Months"
              table={
                <DataTable
                  caption="Average custodial sentence by year"
                  head={["Year", "Average sentence"]}
                  rows={trendTerm.map((t) => [t.label, fmtTerm(t.avgCustodyMonths)])}
                />
              }
            >
              <LineChart
                title={`Average prison sentence for ${lower(o.name)}, months, by year ending June`}
                format="months"
                points={trendTerm.map((t) => ({ label: String(t.year), value: t.avgCustodyMonths! }))}
              />
            </Figure>
          ) : (
            showFines &&
            trendFine.length > 1 && (
              <Figure
                title="Average fine"
                table={
                  <DataTable
                    caption="Average fine by year"
                    head={["Year", "Average fine"]}
                    rows={trendFine.map((t) => [t.label, fmtGbp(t.avgFine)])}
                  />
                }
              >
                <LineChart
                  title={`Average fine for ${lower(o.name)}, by year ending June`}
                  format="gbp"
                  points={trendFine.map((t) => ({ label: String(t.year), value: t.avgFine! }))}
                />
              </Figure>
            )
          )}
          <Figure
            title="People sentenced"
            table={
              <DataTable
                caption="People sentenced by year"
                head={["Year", "Sentenced"]}
                rows={o.trend.map((t) => [t.label, t.sentenced])}
              />
            }
          >
            <ColumnChart
              title={`People sentenced for ${lower(o.name)} each year ending June`}
              format="int"
              points={o.trend.map((t) => ({ label: String(t.year), value: t.sentenced }))}
            />
          </Figure>
        </div>
        <p className="mt-3 text-sm text-ink-3">Years run from July to June; 2026 means July 2025 to June 2026.</p>
      </Section>

      <Section id="areas" title="By police force area">
        <p className="mb-4 max-w-3xl text-ink-2">
          Where the case was dealt with, by police force area, from {sentencing.latestLabel}. Rates are shown only where
          at least {sentencing.minArea} people were sentenced. Differences between areas partly reflect the mix of
          cases, not just how strict local courts are.
        </p>
        <div className="overflow-x-auto rounded-lg border border-rule bg-surface">
          <table className="w-full border-collapse text-sm tabular">
            <thead>
              <tr className="text-left text-ink-2">
                <th className="border-b border-rule px-3 py-2 font-medium">Police force area</th>
                <th className="border-b border-rule px-3 py-2 text-right font-medium">Sentenced</th>
                <th className="border-b border-rule px-3 py-2 text-right font-medium">Sent to prison</th>
                {showCustody && l.avgCustodyMonths != null && (
                  <th className="border-b border-rule px-3 py-2 text-right font-medium">Average prison sentence</th>
                )}
                {showFines && <th className="border-b border-rule px-3 py-2 text-right font-medium">Average fine</th>}
              </tr>
            </thead>
            <tbody>
              <tr className="bg-accent-soft font-semibold">
                <td className="border-b border-rule px-3 py-2">England and Wales</td>
                <td className="border-b border-rule px-3 py-2 text-right">{fmtInt(l.sentenced)}</td>
                <td className="border-b border-rule px-3 py-2 text-right">{pctShort(l.custodyRate)}</td>
                {showCustody && l.avgCustodyMonths != null && (
                  <td className="border-b border-rule px-3 py-2 text-right">{fmtTerm(l.avgCustodyMonths)}</td>
                )}
                {showFines && <td className="border-b border-rule px-3 py-2 text-right">{fmtGbp(l.avgFine)}</td>}
              </tr>
              {areas.map((a) => (
                <tr key={a.name}>
                  <td className="border-b border-rule px-3 py-2">
                    {a.name}
                    {courtsByArea.has(a.name) && (
                      <div className="mt-0.5 text-xs text-ink-3">
                        Crown Court{courtsByArea.get(a.name)!.length > 1 ? "s" : ""}:{" "}
                        {courtsByArea.get(a.name)!.map((c, i) => (
                          <span key={c.slug}>
                            {i > 0 && ", "}
                            <Link href={`/courts/${c.slug}`} className="hover:text-ink hover:underline">
                              {c.name}
                            </Link>
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="border-b border-rule px-3 py-2 text-right">{fmtInt(a.sentenced)}</td>
                  <td className="border-b border-rule px-3 py-2 text-right">{pctShort(a.custodyRate)}</td>
                  {showCustody && l.avgCustodyMonths != null && (
                    <td className="border-b border-rule px-3 py-2 text-right">{fmtTerm(a.avgCustodyMonths)}</td>
                  )}
                  {showFines && <td className="border-b border-rule px-3 py-2 text-right">{fmtGbp(a.avgFine)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="faq" title="Common questions">
        <div className="max-w-3xl space-y-5">
          {qa.map((f) => (
            <div key={f.q}>
              <h3 className="font-semibold">{f.q}</h3>
              <p className="mt-1 text-ink-2">{f.a}</p>
            </div>
          ))}
        </div>
      </Section>

      {related.length > 0 && (
        <Section title={`Other ${o.group.toLowerCase()} offences`}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <li key={r.slug} className="rounded-lg border border-rule bg-surface p-3 text-sm">
                <Link href={`/sentencing/${r.slug}`} className="font-medium hover:underline">
                  {r.name}
                </Link>
                <div className="mt-1 text-ink-2 tabular">
                  {fmtInt(r.latest.sentenced)} sentenced · {pctShort(r.latest.custodyRate)} to prison
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <p className="mt-12 text-sm text-ink-3">
        Source:{" "}
        <a className="link" href={sentencing.source.url}>
          Ministry of Justice, Criminal Justice System statistics
        </a>{" "}
        (Outcomes by Offence, {sentencing.latestLabel}), people only, excluding companies. Covers MoJ offence{" "}
        {o.mojLabels.length === 1 ? "category" : "categories"}: {o.mojLabels.join("; ")}. This is general information,
        not legal advice.{" "}
        <Link className="link" href="/about-the-data">
          About the data
        </Link>
        .
      </p>
    </article>
  );
}
