import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ColumnChart, LineChart } from "@/components/charts";
import { AreaSentencing } from "@/components/area-sentencing";
import { VisitingSection, govukUrl, mapUrl, usefulPhones } from "@/components/court-visit";
import { BarList, Breadcrumbs, DataTable, Figure, Section, StatTile, TrialOutcomeBar } from "@/components/ui";
import { dataset, getCourt, getCourts, national, nearbyCourts, type Court } from "@/lib/courts";
import { getAllCountyCourts, getCountyCourt } from "@/lib/county";
import { getAllMagsCourts, getMagsCourt } from "@/lib/magistrates";
import { CROWN_COURT_OFFENCES, pfaForLcjb } from "@/lib/sentencing";
import { CountyCourtPage, countyMetadata } from "./county";
import { MagistratesCourtPage, magsMetadata } from "./magistrates";
import { SITE, compareWord, fmtDays, fmtInt, fmtMonths, fmtPct, jsonLd, ordinal, quarterEnd } from "@/lib/format";
import { fitDescription, pageMeta } from "@/lib/seo";
import { SameBuilding } from "@/components/same-building";

export function generateStaticParams() {
  return [...getCourts(), ...getAllMagsCourts(), ...getAllCountyCourts()].map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/courts/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = getCourt(slug);
  if (!c) {
    const m = getMagsCourt(slug);
    if (m) return magsMetadata(m);
    const cc = getCountyCourt(slug);
    return cc ? countyMetadata(cc) : {};
  }
  if (c.closed) {
    return pageMeta({
      title: `${c.name} (closed)`,
      description: `${c.name} is closed and no longer hears cases. Find the nearest open Crown Courts, with their waiting times and visitor information.`,
      path: `/courts/${c.slug}`,
      siteImage: false,
    });
  }
  return pageMeta({
    title: `${c.name}: waiting times and delays`,
    description: fitDescription(
      `${fmtInt(c.caseload.open)} cases waiting at ${c.name} (${quarterEnd(c.caseload.asOf)}).`,
      c.trials.ineffectiveRate != null && `${fmtPct(c.trials.ineffectiveRate)} of trials didn’t go ahead as planned.`,
      "Address, phone and opening times.",
    ),
    path: `/courts/${c.slug}`,
    siteImage: false,
  });
}

/** MoJ reason labels: "Prosecution not ready-other" -> "Prosecution not ready: other". */
function tidyReason(r: string): string {
  return r
    .replace(/\s+-\s+/, ": ")
    .replace(/-other\b/i, ": other")
    .replace(/\s+/g, " ")
    .trim();
}

/** Phone lines a Crown Court visitor doesn't need: the building's other jurisdictions. */
const NOT_CROWN =
  /family|social security|single justice|county|civil|magistrates|mediation|finances|payments|enforcement|tribunal/i;

type Tone = "good" | "warning" | "critical";
function toneFor(word: ReturnType<typeof compareWord>): Tone {
  return word === "much worse" ? "critical" : word === "worse" ? "warning" : "good";
}
const vsNational = (word: ReturnType<typeof compareWord>) =>
  word === "about the same"
    ? "About the national average"
    : `${word[0].toUpperCase()}${word.slice(1)} than the national average`;

function headline(c: Court): string {
  const parts: string[] = [];
  const b = c.caseload.backlogMonths;
  if (b != null) {
    const w = compareWord(b, national.backlogMonths);
    parts.push(
      w === "about the same"
        ? `The backlog here is close to the national average`
        : w.includes("worse")
          ? `Cases here face a ${w === "much worse" ? "much " : ""}longer queue than average`
          : `Cases here face a ${w === "much better" ? "much " : ""}shorter queue than average`,
    );
  }
  const r = c.trials.ineffectiveRate;
  if (r != null && c.trials.listed >= 100 && national.trials.ineffectiveRate) {
    const w = compareWord(r, national.trials.ineffectiveRate);
    parts.push(
      w.includes("worse")
        ? `and trials are more likely than average not to go ahead on the day`
        : w === "about the same"
          ? `and trials go ahead about as often as elsewhere`
          : `and trials are more likely than average to go ahead as planned`,
    );
  }
  return parts.join(", ") + ".";
}

function faqs(c: Court) {
  const list: { q: string; a: string }[] = [];
  list.push({
    q: `How many cases are waiting at ${c.name}?`,
    a: `At the ${quarterEnd(c.caseload.asOf)} there were ${fmtInt(c.caseload.open)} open cases at ${c.name}, according to Ministry of Justice statistics.${
      c.caseload.backlogMonths != null
        ? ` That is about ${fmtMonths(c.caseload.backlogMonths)} of new cases at the rate the court received them over the last year (national average: ${fmtMonths(national.backlogMonths)}).`
        : ""
    }`,
  });
  if (c.areaOpenAge.medianDays != null)
    list.push({
      q: `How long do Crown Court cases take in this area?`,
      a: `Statistics are published by area rather than by individual court. In ${c.areaOpenAge.area.replace(" LCJB", "")}, half of the Crown Court trial cases still open at the ${quarterEnd(c.areaOpenAge.asOf!)} had been waiting longer than ${fmtDays(c.areaOpenAge.medianDays)}. Your own case could be quicker or slower: it depends on the offence, the plea and whether the defendant is in custody.`,
    });
  if (c.trials.ineffectiveRate != null)
    list.push({
      q: `Will my trial at ${c.name} go ahead on the day?`,
      a: `From ${c.trials.period}, ${fmtPct(c.trials.effectiveRate)} of trials listed at ${c.name} went ahead as planned and ${fmtPct(c.trials.ineffectiveRate)} were "ineffective": they could not start on the day and had to be re-listed. The rest "cracked", usually because of a late guilty plea or the prosecution dropping the case.`,
    });
  list.push({
    q: `How do I find out who is in court today at ${c.name}?`,
    a: `HM Courts & Tribunals Service publishes daily hearing lists on its Court and Tribunal Hearings service, usually the afternoon before. Lists can change at short notice, so always check your court letter or contact the court.`,
  });
  if (c.address.postcode)
    list.push({
      q: `Where is ${c.name}?`,
      a: `${[...c.address.lines, c.address.town, c.address.postcode].filter(Boolean).join(", ")}.`,
    });
  return list;
}

// These pages are SEO landing pages, so they must prerender as complete, visible HTML.
// Reading `params` inside <Suspense> (the instant-navigation fix) would ship a skeleton with
// the report hidden until JS swaps it in, so we opt this page out of instant-navigation
// validation instead. Rendering is unchanged: all court pages are still fully prerendered.
export const instant = false;

export default async function CourtPage({ params }: PageProps<"/courts/[slug]">) {
  const { slug } = await params;
  const c = getCourt(slug);
  if (!c) {
    const m = getMagsCourt(slug);
    if (m) return <MagistratesCourtPage c={m} />;
    const cc = getCountyCourt(slug);
    if (!cc) notFound();
    return <CountyCourtPage c={cc} />;
  }
  if (c.closed) return <ClosedCourt c={c} />;

  const cl = c.caseload;
  const t = c.trials;
  const backlogWord = cl.backlogMonths != null ? compareWord(cl.backlogMonths, national.backlogMonths) : null;
  const trialWord =
    t.ineffectiveRate != null && t.listed >= 100 && national.trials.ineffectiveRate
      ? compareWord(t.ineffectiveRate, national.trials.ineffectiveRate)
      : null;
  const openChange = cl.openYearAgo ? (cl.open - cl.openYearAgo) / cl.openYearAgo : null;
  const nearby = nearbyCourts(c);
  const qa = faqs(c);
  const pfa = pfaForLcjb(c.lcjb);
  const phones = usefulPhones(c.phones, NOT_CROWN);
  const enquiries = phones.find((p) => /enquir/i.test(p.label)) ?? phones[0];
  const govuk = govukUrl(c);
  const map = mapUrl(c);

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Courthouse",
      name: c.name,
      url: `${SITE.url}/courts/${c.slug}`,
      ...(c.address.postcode && {
        address: {
          "@type": "PostalAddress",
          streetAddress: c.address.lines.join(", "),
          addressLocality: c.address.town,
          postalCode: c.address.postcode,
          addressCountry: "GB",
        },
      }),
      ...(c.lat != null && { geo: { "@type": "GeoCoordinates", latitude: c.lat, longitude: c.lon } }),
      ...(enquiries && { telephone: enquiries.number }),
      ...(govuk && { sameAs: [govuk] }),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: qa.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Crown Courts", item: `${SITE.url}/crown-courts` },
        { "@type": "ListItem", position: 2, name: c.name, item: `${SITE.url}/courts/${c.slug}` },
      ],
    },
  ];

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Breadcrumbs items={[{ href: "/crown-courts", label: "Crown Courts" }, { label: c.name }]} />

      <header className="mt-6">
        <p className="eyebrow">
          Crown Court · {c.region} · {c.lcjb.replace(" LCJB", "")}
        </p>
        <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">{c.name}</h1>
        <p className="mt-2 text-ink-2">
          {[...c.address.lines, c.address.town, c.address.postcode].filter(Boolean).join(", ")}
          {map && (
            <>
              {" · "}
              <a className="link" href={map}>
                Map
              </a>
            </>
          )}
          {enquiries && (
            <>
              {" · "}
              <a className="link tabular" href={`tel:${enquiries.number.replace(/\s/g, "")}`}>
                {enquiries.number}
              </a>
            </>
          )}
        </p>
        <SameBuilding c={c} />
        <p className="mt-6 max-w-3xl border-l-[3px] border-ribbon pl-4 font-serif text-2xl leading-snug">
          {headline(c)}
        </p>
      </header>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Open cases"
          value={fmtInt(cl.open)}
          note={
            openChange != null
              ? `${openChange >= 0 ? "Up" : "Down"} ${fmtPct(Math.abs(openChange))} on a year earlier (${quarterEnd(cl.asOf)})`
              : quarterEnd(cl.asOf)
          }
        />
        <StatTile
          label="Months of cases waiting"
          value={cl.backlogMonths != null ? cl.backlogMonths.toFixed(1) : "–"}
          status={backlogWord ? { tone: toneFor(backlogWord), text: vsNational(backlogWord) } : undefined}
          note={
            cl.backlogRank
              ? `${ordinal(cl.backlogRank)} longest of ${dataset.rankedCourts.backlog} courts · national ${national.backlogMonths.toFixed(1)}`
              : undefined
          }
        />
        <StatTile
          label="Trials that didn’t go ahead"
          value={fmtPct(t.ineffectiveRate)}
          status={trialWord ? { tone: toneFor(trialWord), text: vsNational(trialWord) } : undefined}
          note={
            t.ineffectiveRank
              ? `${ordinal(t.ineffectiveRank)} worst of ${dataset.rankedCourts.trials} courts · national ${fmtPct(national.trials.ineffectiveRate)}`
              : `Too few trials to rank (${fmtInt(t.listed)})`
          }
        />
        <StatTile
          label="Typical wait so far, this area"
          value={c.areaOpenAge.medianDays != null ? `${Math.round(c.areaOpenAge.medianDays)} days` : "–"}
          note={`Median age of open trial cases in ${c.areaOpenAge.area.replace(" LCJB", "")} · national ${national.openMedianDays ?? "–"} days`}
        />
      </div>

      <details className="mt-6 max-w-3xl text-sm">
        <summary className="cursor-pointer font-medium text-ink-2 hover:text-ink">What do these figures mean?</summary>
        <div className="mt-3 rounded-lg border border-rule bg-surface p-4 sm:p-5">
          <dl className="space-y-3 text-ink-2">
            {cl.backlogMonths != null && (
              <div>
                <dt className="inline font-medium text-ink">Months of cases waiting </dt>
                <dd className="inline">
                  compares the queue with how fast new cases arrive. The {fmtInt(cl.open)} open cases are about{" "}
                  {Math.round(cl.backlogMonths)} months’ worth of new cases at this court’s recent rate. It measures the
                  size of the queue, not how long any one case will take.
                </dd>
              </div>
            )}
            {c.areaOpenAge.medianDays != null && (
              <div>
                <dt className="inline font-medium text-ink">Typical wait so far </dt>
                <dd className="inline">
                  is how long cases have already been waiting, not their total wait. Half the trial cases waiting in{" "}
                  {c.areaOpenAge.area.replace(" LCJB", "")} at the {quarterEnd(c.areaOpenAge.asOf ?? cl.asOf)} had been
                  waiting more than {fmtDays(c.areaOpenAge.medianDays)}, and they hadn’t finished yet. It covers the
                  wider area because MoJ doesn’t publish it for single courts.
                </dd>
              </div>
            )}
            {t.ineffectiveRate != null && t.listed > 0 && (
              <div>
                <dt className="inline font-medium text-ink">Trials that didn’t go ahead </dt>
                <dd className="inline">
                  counts trials that were listed for a day but couldn’t start, and had to be moved to a later date. Of
                  the {fmtInt(t.listed)} trials listed from {t.period}, {fmtInt(t.ineffective)} didn’t go ahead.
                </dd>
              </div>
            )}
          </dl>
          <p className="mt-3 text-ink-3">
            <Link href="/about-the-data" className="link">
              How we calculate these figures
            </Link>
          </p>
        </div>
      </details>

      <Section id="backlog" title="How many cases are waiting">
        <p className="max-w-3xl text-ink-2">
          Open cases at the end of each quarter: cases received by the court that haven’t yet been completed. Over the
          last 12 months the court received {fmtInt(cl.receipts12m)} cases and completed {fmtInt(cl.disposals12m)}
          {cl.disposals12m < cl.receipts12m ? ", so the queue grew." : ", so the queue shrank."}
        </p>
        <div className="mt-5">
          <Figure
            title="Open cases at the end of each quarter"
            table={
              <DataTable
                caption={`Cases received, completed and open at ${c.name} by quarter`}
                head={["Quarter", "Received", "Completed", "Open at end"]}
                rows={cl.series.map((p) => [p.q, p.receipts, p.disposals, p.open])}
              />
            }
          >
            <LineChart
              title={`Open cases at ${c.name} by quarter`}
              points={cl.series.map((p) => ({ label: p.q, value: p.open }))}
            />
          </Figure>
        </div>
        {cl.openByOffence.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-3 font-semibold">What the waiting cases are for</h3>
            <BarList items={cl.openByOffence.slice(0, 8).map((o) => ({ label: o.group, count: o.open }))} />
          </div>
        )}
      </Section>

      <Section id="trials" title="Will a trial go ahead on the day?">
        <p className="max-w-3xl text-ink-2">
          What happened to the {fmtInt(t.listed)} trials listed at {c.name} from {t.period}.
        </p>
        <div className="mt-5 rounded-lg border border-rule bg-surface p-4 sm:p-5">
          <TrialOutcomeBar t={t} />
        </div>
        {t.topIneffectiveReasons.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-3 font-semibold">Why trials didn’t go ahead</h3>
            <BarList items={t.topIneffectiveReasons.map((r) => ({ label: tidyReason(r.reason), count: r.count }))} />
          </div>
        )}
        {t.yearly.length > 1 && (
          <div className="mt-8">
            <Figure
              title="Share of trials that didn’t go ahead, by year"
              table={
                <DataTable
                  caption="Ineffective trial rate by year"
                  head={["Year", "Trials listed", "Didn’t go ahead"]}
                  rows={t.yearly.map((y) => [String(y.year), y.listed, fmtPct(y.ineffectiveRate, 1)])}
                />
              }
            >
              <ColumnChart
                title={`Ineffective trial rate at ${c.name} by year`}
                points={t.yearly.map((y) => ({ label: String(y.year), value: y.ineffectiveRate ?? 0 }))}
                format="pct"
                reference={
                  national.trials.ineffectiveRate != null
                    ? {
                        value: national.trials.ineffectiveRate,
                        label: `National average, last 12 months: ${fmtPct(national.trials.ineffectiveRate)}`,
                      }
                    : undefined
                }
              />
            </Figure>
          </div>
        )}
      </Section>

      <VisitingSection c={c} phones={phones} />

      {pfa && <AreaSentencing pfa={pfa} courtName={c.name} slugs={CROWN_COURT_OFFENCES} kind="crown" />}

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

      {nearby.length > 0 && (
        <Section title="Nearby Crown Courts">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {nearby.map(({ court: n, km }) => (
              <li key={n.slug} className="rounded-lg border border-rule bg-surface p-3 text-sm">
                <Link href={`/courts/${n.slug}`} className="font-medium hover:underline">
                  {n.name}
                </Link>
                <div className="mt-1 text-ink-2 tabular">
                  {km.toFixed(0)} km · {n.caseload.backlogMonths?.toFixed(1) ?? "–"} months waiting
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <p className="mt-12 text-sm text-ink-3">
        Source:{" "}
        <a className="link" href={dataset.source.url}>
          Ministry of Justice, Criminal court statistics quarterly
        </a>{" "}
        (caseload to {quarterEnd(cl.asOf)}; trials {t.period}). &ldquo;Months of cases waiting&rdquo; is open cases
        divided by the average number of new cases a month over the last year.{" "}
        <Link className="link" href="/about-the-data">
          How we calculate this
        </Link>
        .
      </p>
    </article>
  );
}

/** A court GOV.UK lists as closed: say so plainly and send people to open courts nearby. */
function ClosedCourt({ c }: { c: Court }) {
  const nearby = nearbyCourts(c);
  const address = [...c.address.lines, c.address.town, c.address.postcode].filter(Boolean).join(", ");
  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <Breadcrumbs items={[{ href: "/crown-courts", label: "Crown Courts" }, { label: c.name }]} />
      <header className="mt-6">
        <p className="eyebrow">Crown Court · {c.region} · Closed</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">{c.name}</h1>
        {address && <p className="mt-2 text-ink-2">{address}</p>}
      </header>
      <div
        role="note"
        className="mt-6 max-w-3xl rounded-lg border-2 border-ink bg-surface p-5 shadow-[4px_4px_0_var(--ink)]"
      >
        <p className="font-serif text-2xl font-semibold">This court is closed</p>
        <p className="mt-2 text-ink-2">
          GOV.UK lists {c.name} as closed, and Ministry of Justice statistics show no Crown Court cases there
          {c.lastActive ? ` since the ${quarterEnd(c.lastActive)}` : ""}. If you have a letter about a hearing, go to
          the court named in it, and check with that court if you are unsure.
        </p>
      </div>
      {nearby.length > 0 && (
        <Section title="Open Crown Courts nearby">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {nearby.map(({ court: n, km }) => (
              <li key={n.slug} className="rounded-lg border border-rule bg-surface p-3 text-sm">
                <Link href={`/courts/${n.slug}`} className="font-medium hover:underline">
                  {n.name}
                </Link>
                <div className="mt-1 text-ink-2 tabular">
                  {km.toFixed(0)} km · {n.caseload.backlogMonths?.toFixed(1) ?? "–"} months waiting
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <p className="mt-12 text-sm text-ink-3">
        Sources: GOV.UK Find a court or tribunal (court status) and Ministry of Justice, Criminal court statistics
        quarterly (caseload).
      </p>
    </article>
  );
}
