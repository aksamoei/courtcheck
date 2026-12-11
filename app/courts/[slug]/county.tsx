import type { Metadata } from "next";
import Link from "next/link";
import { LineChart } from "@/components/charts";
import { VisitingSection, fullAddress, govukUrl, mapUrl, usefulPhones } from "@/components/court-visit";
import { BarList, Breadcrumbs, DataTable, Figure, Section, StatTile } from "@/components/ui";
import { type CountyCourt, county, countyNational, getCountyCourts } from "@/lib/county";
import { SITE, compareWord, fmtInt, fmtPct, jsonLd, ordinal } from "@/lib/format";
import { nearest } from "@/lib/magistrates";
import { fitDescription, pageMeta } from "@/lib/seo";
import { FamilySection } from "@/components/family-section";
import { SameBuilding } from "@/components/same-building";
import { areaLabel, family, familyFor } from "@/lib/family";

/** Phone lines a county court visitor doesn't need: the building's other jurisdictions. */
/** For courts that also hear family cases: keep the family lines. */
const NOT_COUNTY_OR_FAMILY = /crown|magistrates|crime|criminal|probate|tribunal|social security|employment|witness/i;
const NOT_COUNTY =
  /family|crown|magistrates|crime|criminal|adoption|children|divorce|probate|tribunal|social security|employment|witness/i;

const nat = countyNational;
const tidyName = (s: string) => s.replace(/\s+/g, " ").replace(/'/g, "’").trim();
const weeks = (n: number) => `${Math.round(n)} weeks`;

type Tone = "good" | "warning" | "critical";
const toneFor = (w: ReturnType<typeof compareWord>): Tone =>
  w === "much worse" ? "critical" : w === "worse" ? "warning" : "good";
const vsNational = (w: ReturnType<typeof compareWord>) =>
  w === "about the same"
    ? "About the national average"
    : `${w[0].toUpperCase()}${w.slice(1)} than the national average`;

export function countyMetadata(c: CountyCourt): Metadata {
  if (c.closed)
    return pageMeta({
      title: `${c.name} (closed)`,
      description: `${c.name} is closed. Find the nearest open county courts, with their waiting times and visitor information.`,
      path: `/courts/${c.slug}`,
      siteImage: false,
    });
  return pageMeta({
    title: `${c.name}: waiting times and visitor info`,
    description: fitDescription(
      c.smallClaims
        ? `Small claims at ${c.name} take about ${weeks(c.smallClaims.weeks)} to reach a hearing (national: ${weeks(nat.smallClaims.weeks)}).`
        : `${c.name}: how long claims take, possession claims and visitor information.`,
      "Address, phone and opening times.",
    ),
    path: `/courts/${c.slug}`,
    siteImage: false,
  });
}

function headline(c: CountyCourt): string {
  const s = c.smallClaims;
  if (s) {
    const w = compareWord(s.weeks, nat.smallClaims.weeks);
    const how =
      w === "about the same"
        ? "about the same as the average for England and Wales"
        : w.includes("worse")
          ? `${w === "much worse" ? "much " : ""}longer than the average of ${weeks(nat.smallClaims.weeks)}`
          : `${w === "much better" ? "much " : ""}quicker than the average of ${weeks(nat.smallClaims.weeks)}`;
    return `A small claim here takes about ${weeks(s.weeks)} from being issued to its hearing, ${how}.`;
  }
  if (c.trials)
    return `A fast, multi or intermediate track claim here takes about ${weeks(c.trials.weeks)} to reach trial, against ${weeks(nat.trials.weeks)} nationally.`;
  return "";
}

function faqs(c: CountyCourt): { q: string; a: string }[] {
  const list: { q: string; a: string }[] = [];
  if (c.smallClaims)
    list.push({
      q: `How long does a small claim take at ${c.name}?`,
      a: `Small claims that reached a hearing at ${c.name} from ${county.period} took an average of ${weeks(c.smallClaims.weeks)} from the claim being issued, according to Ministry of Justice statistics. The average for England and Wales was ${weeks(nat.smallClaims.weeks)}. Many claims never need a hearing: they are paid, settled or decided without one.`,
    });
  if (c.trials)
    list.push({
      q: `How long until a trial at ${c.name}?`,
      a: `Fast, multi and intermediate track claims that reached trial at ${c.name} from ${county.period} took an average of ${weeks(c.trials.weeks)} from issue, against ${weeks(nat.trials.weeks)} nationally.`,
    });
  list.push({
    q: "What is a small claim?",
    a: "Most claims worth up to £10,000 go to the small claims track, which is designed for people without a lawyer. Personal injury and housing disrepair claims have lower limits. Larger claims go to the fast track (usually up to £25,000), the intermediate track (up to £100,000) or the multi-track.",
  });
  const fam = familyFor(c.slug);
  const ca = fam?.figures.childArrangements;
  if (fam && ca)
    list.push({
      q: `How long do child arrangements cases take at ${c.name}?`,
      a: `Family court figures are published for areas, not single courts. In ${fam.kind === "area" ? `the ${areaLabel(fam.name)} area` : fam.name}, child arrangements cases that finished from ${family.period} took an average of ${weeks(ca.weeks)} from application, and ${fmtPct(ca.within26)} finished within 26 weeks. Across England and Wales the average was ${weeks(family.national.childArrangements!.weeks)}.`,
    });
  const p = c.possession;
  if (p.claimsTotal12m > 0)
    list.push({
      q: `How many possession claims does ${c.name} deal with?`,
      a: `From ${county.period}, ${fmtInt(p.claimsTotal12m)} mortgage and landlord possession claims were made at ${c.name}: ${fmtInt(p.claims12m.privateLandlord)} by private landlords, ${fmtInt(p.claims12m.socialLandlord)} by social landlords, ${fmtInt(p.claims12m.accelerated)} through the accelerated procedure and ${fmtInt(p.claims12m.mortgage)} by mortgage lenders. County court bailiffs carried out ${fmtInt(p.repossessionsTotal12m)} repossessions.`,
    });
  list.push({
    q: `How do I find out who is in court today at ${c.name}?`,
    a: "HM Courts & Tribunals Service publishes daily hearing lists on its Court and Tribunal Hearings service, usually the afternoon before. Lists can change at short notice, so always check your court letter or contact the court.",
  });
  if (c.address.postcode) list.push({ q: `Where is ${c.name}?`, a: `${fullAddress(c)}.` });
  return list;
}

function ClosedCountyCourt({ c }: { c: CountyCourt }) {
  const nearby = nearest(c, getCountyCourts(), 4);
  const address = fullAddress(c);
  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <Breadcrumbs items={[{ href: "/county-courts", label: "County courts" }, { label: c.name }]} />
      <header className="mt-6">
        <p className="eyebrow">County court · Closed</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">{c.name}</h1>
        {address && <p className="mt-2 text-ink-2">{address}</p>}
      </header>
      <div
        role="note"
        className="mt-6 max-w-3xl rounded-lg border-2 border-ink bg-surface p-5 shadow-[4px_4px_0_var(--ink)]"
      >
        <p className="font-serif text-2xl font-semibold">This court is closed</p>
        <p className="mt-2 text-ink-2">
          GOV.UK lists {c.name} as closed. If you have a letter about a hearing, go to the court named in it, and check
          with that court if you are unsure.
        </p>
      </div>
      {nearby.length > 0 && (
        <Section title="Open county courts nearby">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {nearby.map(({ court: n, km }) => (
              <li key={n.slug} className="rounded-lg border border-rule bg-surface p-3 text-sm">
                <Link href={`/courts/${n.slug}`} className="font-medium hover:underline">
                  {n.name}
                </Link>
                <div className="mt-1 text-ink-2 tabular">{km.toFixed(0)} km</div>
              </li>
            ))}
          </ul>
        </Section>
      )}
      <p className="mt-12 text-sm text-ink-3">Source: GOV.UK Find a court or tribunal (court status).</p>
    </article>
  );
}

function WaitingFigure({
  to,
  label,
  w,
  national,
}: {
  to: "hearing" | "trial";
  label: string;
  w: NonNullable<CountyCourt["smallClaims"]>;
  national: number;
}) {
  return (
    <Figure
      title={`${label}: average weeks from claim to ${to}`}
      note={`Each quarter, for cases heard in that quarter. National average over the year: ${weeks(national)}.`}
      table={
        <DataTable
          caption={`${label}: average weeks from claim to ${to} by quarter`}
          head={["Quarter", "Average weeks"]}
          rows={w.series.map((p) => [p.q, p.weeks.toFixed(1)])}
        />
      }
    >
      <LineChart
        title={`${label}: average weeks from claim to ${to} by quarter`}
        format="weeks"
        points={w.series.map((p) => ({ label: p.q, value: p.weeks }))}
      />
    </Figure>
  );
}

export function CountyCourtPage({ c }: { c: CountyCourt }) {
  if (c.closed) return <ClosedCountyCourt c={c} />;
  const s = c.smallClaims;
  const t = c.trials;
  const p = c.possession;
  const smallWord = s ? compareWord(s.weeks, nat.smallClaims.weeks) : null;
  const trialWord = t ? compareWord(t.weeks, nat.trials.weeks) : null;
  const fam = familyFor(c.slug);
  const phones = usefulPhones(c.phones, fam ? NOT_COUNTY_OR_FAMILY : NOT_COUNTY);
  const enquiries = phones.find((x) => /enquir/i.test(x.label)) ?? phones[0];
  const govuk = govukUrl(c);
  const map = mapUrl(c);
  const lead = headline(c);
  const qa = faqs(c);
  const nearby = nearest(c, getCountyCourts(), 6);
  const min = county.minimums;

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
        { "@type": "ListItem", position: 1, name: "County courts", item: `${SITE.url}/county-courts` },
        { "@type": "ListItem", position: 2, name: c.name, item: `${SITE.url}/courts/${c.slug}` },
      ],
    },
  ];

  const claimTypes = [
    { label: "Private landlords", count: p.claims12m.privateLandlord },
    { label: "Social landlords", count: p.claims12m.socialLandlord },
    { label: "Accelerated procedure (landlords)", count: p.claims12m.accelerated },
    { label: "Mortgage lenders", count: p.claims12m.mortgage },
  ].filter((x) => x.count > 0);

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Breadcrumbs items={[{ href: "/county-courts", label: "County courts" }, { label: c.name }]} />

      <header className="mt-6">
        <p className="eyebrow">County court · Civil claims{c.address.town ? ` · ${c.address.town}` : ""}</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">{c.name}</h1>
        <p className="mt-2 text-ink-2">
          {fullAddress(c)}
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
        {c.govukName && tidyName(c.govukName) !== c.name && (
          <p className="mt-1 text-sm text-ink-3">GOV.UK lists this building as {tidyName(c.govukName)}.</p>
        )}
        <SameBuilding c={c} />
        {lead && (
          <p className="mt-6 max-w-3xl border-l-[3px] border-ribbon pl-4 font-serif text-2xl leading-snug">{lead}</p>
        )}
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <StatTile
          label="Small claims: claim to hearing"
          value={s ? weeks(s.weeks) : "–"}
          status={smallWord ? { tone: toneFor(smallWord), text: vsNational(smallWord) } : undefined}
          note={
            s?.rank
              ? `${ordinal(s.rank)} longest of ${county.ranked.smallClaims} courts · national ${weeks(nat.smallClaims.weeks)}`
              : `Too few hearings to quote (under ${min.smallClaims} a year)`
          }
        />
        <StatTile
          label="Fast, multi and intermediate track: claim to trial"
          value={t ? weeks(t.weeks) : "–"}
          status={trialWord ? { tone: toneFor(trialWord), text: vsNational(trialWord) } : undefined}
          note={
            t?.rank
              ? `${ordinal(t.rank)} longest of ${county.ranked.trials} courts · national ${weeks(nat.trials.weeks)}`
              : `Too few trials to quote (under ${min.trials} a year)`
          }
        />
        <StatTile
          label="Possession claims, last 12 months"
          value={fmtInt(p.claimsTotal12m)}
          note={`${fmtInt(p.repossessionsTotal12m)} repossessions by county court bailiffs`}
        />
      </div>

      {(s || t) && (
        <Section id="waiting" title="How long until a hearing">
          <p className="max-w-3xl text-ink-2">
            Average time from a claim being issued to its hearing or trial, for cases heard at {c.name} from{" "}
            {county.period}
            {s && t
              ? `: ${fmtInt(s.hearings12m)} small claims hearings and ${fmtInt(t.hearings12m)} trials`
              : s
                ? `: ${fmtInt(s.hearings12m)} small claims hearings`
                : `: ${fmtInt(t!.hearings12m)} trials`}
            . Claims are issued centrally, so the wait includes the time before a case is sent to this court.
          </p>
          <div className="mt-5 grid gap-6 lg:grid-cols-2">
            {s && <WaitingFigure label="Small claims" to="hearing" w={s} national={nat.smallClaims.weeks} />}
            {t && (
              <WaitingFigure label="Fast, multi and intermediate track" to="trial" w={t} national={nat.trials.weeks} />
            )}
          </div>
        </Section>
      )}

      {p.claimsTotal12m > 0 && (
        <Section id="possession" title="Possession claims and evictions">
          <p className="max-w-3xl text-ink-2">
            Claims by landlords and mortgage lenders to take back a home, made at {c.name} from {county.period}. When a
            possession order is not obeyed, county court bailiffs carry out the eviction: they did so{" "}
            {fmtInt(p.repossessionsTotal12m)} times here in the same period.
          </p>
          <div className="mt-5 grid gap-6 lg:grid-cols-[2fr_3fr]">
            <div>
              <h3 className="mb-3 font-semibold">Who made the claims</h3>
              <BarList items={claimTypes} />
            </div>
            <Figure
              title="Possession claims each quarter"
              table={
                <DataTable
                  caption={`Possession claims and bailiff repossessions at ${c.name} by quarter`}
                  head={["Quarter", "Possession claims", "Bailiff repossessions"]}
                  rows={p.series.map((x) => [x.q, x.claims, x.repossessions])}
                />
              }
            >
              <LineChart
                title={`Possession claims at ${c.name} by quarter`}
                points={p.series.map((x) => ({ label: x.q, value: x.claims }))}
              />
            </Figure>
          </div>
        </Section>
      )}

      {fam && <FamilySection courtName={c.name} kind={fam.kind} name={fam.name} f={fam.figures} />}

      <VisitingSection c={c} phones={phones} />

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
        <Section title="Nearby county courts">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {nearby.map(({ court: n, km }) => (
              <li key={n.slug} className="rounded-lg border border-rule bg-surface p-3 text-sm">
                <Link href={`/courts/${n.slug}`} className="font-medium hover:underline">
                  {n.name}
                </Link>
                <div className="mt-1 text-ink-2 tabular">
                  {km.toFixed(0)} km
                  {n.smallClaims && ` · small claims ${weeks(n.smallClaims.weeks)}`}
                </div>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <p className="mt-12 text-sm text-ink-3">
        Source:{" "}
        <a className="link" href={county.source.url}>
          Ministry of Justice, Civil justice statistics quarterly
        </a>{" "}
        ({county.period}). Waiting times are averages over the year, weighted by the number of hearings each quarter; we
        only quote them for courts with at least {min.smallClaims} small claims hearings or {min.trials} trials in the
        year.{" "}
        <Link className="link" href="/about-the-data#county-courts">
          How we calculate this
        </Link>
        .
      </p>
    </article>
  );
}
