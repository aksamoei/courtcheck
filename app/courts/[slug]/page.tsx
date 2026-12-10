import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ColumnChart, LineChart } from "@/components/charts";
import { BarList, Breadcrumbs, DataTable, Figure, Section, StatTile, TrialOutcomeBar } from "@/components/ui";
import { dataset, getCourt, getCourts, national, nearbyCourts, type Court } from "@/lib/courts";
import { CROWN_COURT_OFFENCES, fmtTerm, getOffence, pfaForLcjb, pfaLabel, sentencing } from "@/lib/sentencing";
import { SITE, compareWord, fmtDays, fmtInt, fmtMonths, fmtPct, jsonLd, ordinal, quarterEnd } from "@/lib/format";

export function generateStaticParams() {
  return getCourts().map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/courts/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = getCourt(slug);
  if (!c) return {};
  if (c.closed) {
    const title = `${c.name} (closed)`;
    const description = `${c.name} is closed and no longer hears cases. Find the nearest open Crown Courts, with their waiting times and visitor information.`;
    return { title, description, alternates: { canonical: `/courts/${c.slug}` }, openGraph: { title, description } };
  }
  const title = `${c.name}: waiting times and delays`;
  const description = `${fmtInt(c.caseload.open)} cases waiting at ${c.name} (${quarterEnd(c.caseload.asOf)}). ${
    c.trials.ineffectiveRate != null ? `${fmtPct(c.trials.ineffectiveRate)} of trials didn’t go ahead as planned. ` : ""
  }Address, phone and opening times.`;
  return { title, description, alternates: { canonical: `/courts/${c.slug}` }, openGraph: { title, description } };
}

/** MoJ reason labels: "Prosecution not ready-other" -> "Prosecution not ready: other". */
function tidyReason(r: string): string {
  return r
    .replace(/\s+-\s+/, ": ")
    .replace(/-other\b/i, ": other")
    .replace(/\s+/g, " ")
    .trim();
}

/** Phone lines a Crown Court visitor needs: drop fax, DX and other jurisdictions' lines, and repeats. */
const NOT_FOR_VISITORS =
  /fax|^dx$|family|social security|single justice|county|civil|magistrates|mediation|finances|payments|enforcement|tribunal/i;
function usefulPhones(phones: Court["phones"]): Court["phones"] {
  const seen = new Set<string>();
  return phones.filter((p) => {
    const key = p.number.replace(/\s/g, "");
    if (NOT_FOR_VISITORS.test(p.label) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** "09:00-17:00" -> "9am to 5pm"; anything else is left as published. */
function tidyHours(h: string): string {
  const t = (hh: string, mm: string) => {
    const n = Number(hh);
    const suffix = n >= 12 ? "pm" : "am";
    const h12 = n % 12 || 12;
    return mm === "00" ? `${h12}${suffix}` : `${h12}:${mm}${suffix}`;
  };
  return h.replace(
    /\b(\d{1,2})[:.](\d{2})\s*(?:-|–|to)\s*(\d{1,2})[:.](\d{2})\b/g,
    (_, a, b, c2, d) => `${t(a, b)} to ${t(c2, d)}`,
  );
}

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
  if (!c) notFound();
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
  const pct = (r: number | null | undefined) => fmtPct(r, r != null && r > 0 && r < 0.01 ? 1 : 0);
  // Same unit for both figures in a row, so they compare at a glance.
  const termPair = (here: number | null, ew: number | null) => {
    if (here == null || ew == null) return fmtTerm(here);
    const years = Math.max(here, ew) >= 24;
    const one = (n: number) => n.toFixed(1).replace(/\.0$/, "");
    const f = (m: number) => (years ? `${one(m / 12)} years` : `${one(m)} months`);
    return (
      <>
        {f(here)} <span className="text-ink-3">({f(ew)})</span>
      </>
    );
  };
  const sentRows = pfa
    ? CROWN_COURT_OFFENCES.map((slug) => getOffence(slug))
        .filter((o) => o != null)
        .map((o) => ({ o, a: o.areas.find((x) => x.name === pfa) }))
        .filter((r) => r.a && r.a.custodyRate != null)
    : [];
  const phones = usefulPhones(c.phones);
  const enquiries = phones.find((p) => /enquir/i.test(p.label)) ?? phones[0];
  const govuk = c.govukSlug ? `https://www.find-court-tribunal.service.gov.uk/courts/${c.govukSlug}` : null;
  const mapUrl = c.lat != null ? `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lon}` : null;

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
          {mapUrl && (
            <>
              {" · "}
              <a className="link" href={mapUrl}>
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

      <Section id="visiting" title="Visiting the court">
        <div className="grid gap-8 md:grid-cols-[5fr_6fr]">
          <dl className="divide-y divide-rule self-start rounded-lg border border-rule bg-surface text-sm">
            <div className="px-4 py-3.5 sm:px-5">
              <dt className="eyebrow">Address</dt>
              <dd className="mt-1.5">
                {[...c.address.lines, c.address.town, c.address.postcode].filter(Boolean).join(", ")}
                {mapUrl && (
                  <>
                    {" · "}
                    <a className="link" href={mapUrl}>
                      Map
                    </a>
                  </>
                )}
              </dd>
            </div>
            {c.openingTimes.length > 0 && (
              <div className="px-4 py-3.5 sm:px-5">
                <dt className="eyebrow">Opening times</dt>
                <dd className="mt-1.5">
                  <ul className="space-y-0.5">
                    {c.openingTimes.map((o, i) => (
                      // GOV.UK data can repeat a label with different hours (e.g. Crown vs County counter)
                      <li key={`${i}-${o.label}`} className="flex justify-between gap-4">
                        <span className="text-ink-2">{o.label}</span>
                        <span className="tabular">{tidyHours(o.hours)}</span>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
            {phones.length > 0 && (
              <div className="px-4 py-3.5 sm:px-5">
                <dt className="eyebrow">Phone</dt>
                <dd className="mt-1.5">
                  <ul className="space-y-0.5">
                    {phones.map((p, i) => (
                      <li key={`${i}-${p.number}`} className="flex justify-between gap-4">
                        <span className="text-ink-2">{p.label}</span>
                        <a className="link whitespace-nowrap tabular" href={`tel:${p.number.replace(/\s/g, "")}`}>
                          {p.number}
                        </a>
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
            )}
            <div className="px-4 py-3.5 sm:px-5">
              <dt className="eyebrow">Who’s in court today</dt>
              <dd className="mt-1.5">
                Hearing lists are published on the{" "}
                <a className="link" href="https://www.court-tribunal-hearings.service.gov.uk/">
                  Court and Tribunal Hearings service
                </a>
                , usually the afternoon before.
              </dd>
            </div>
          </dl>
          {c.facilities.length > 0 && (
            <div className="text-sm">
              <h3 className="eyebrow">Facilities</h3>
              <ul className="mt-2 divide-y divide-rule">
                {c.facilities.map((f, i) => (
                  <li key={`${i}-${f.name}`} className="py-2">
                    <span className="font-medium">{f.name}</span>
                    {f.detail && f.detail.toLowerCase() !== f.name.toLowerCase() && (
                      <span className="mt-0.5 block text-ink-2">{f.detail}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        {govuk && (
          <p className="mt-4 text-sm text-ink-2">
            Details from{" "}
            <a className="link" href={govuk}>
              GOV.UK Find a court or tribunal
            </a>
            . Check there or with the court before you travel.
          </p>
        )}
      </Section>

      {pfa && sentRows.length > 0 && (
        <Section id="sentencing" title="Sentences in this area">
          <p className="max-w-3xl text-ink-2">
            Sentencing figures are published by police force area, not by court. {c.name} is in {pfaLabel(pfa)}. These
            are sentences for common Crown Court offences there from {sentencing.latestLabel}, from all courts in the
            area (including magistrates’ courts), compared with England and Wales.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-rule bg-surface">
            <table className="w-full min-w-[38rem] border-collapse text-sm tabular">
              <thead>
                <tr className="text-left text-ink-2">
                  <th className="border-b border-rule px-3 py-2 font-medium">Offence</th>
                  <th className="border-b border-rule px-3 py-2 text-right font-medium">Sentenced here</th>
                  <th className="border-b border-rule px-3 py-2 text-right font-medium">Sent to prison (E&amp;W)</th>
                  <th className="border-b border-rule px-3 py-2 text-right font-medium">
                    Average prison sentence (E&amp;W)
                  </th>
                </tr>
              </thead>
              <tbody>
                {sentRows.map(({ o, a }) => (
                  <tr key={o.slug}>
                    <td className="border-b border-rule px-3 py-2">
                      <Link href={`/sentencing/${o.slug}#areas`} className="link">
                        {o.name}
                      </Link>
                    </td>
                    <td className="border-b border-rule px-3 py-2 text-right">{fmtInt(a!.sentenced)}</td>
                    <td className="border-b border-rule px-3 py-2 text-right">
                      {pct(a!.custodyRate)} <span className="text-ink-3">({pct(o.latest.custodyRate)})</span>
                    </td>
                    <td className="border-b border-rule px-3 py-2 text-right">
                      {termPair(a!.avgCustodyMonths, o.latest.avgCustodyMonths)}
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
      )}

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
