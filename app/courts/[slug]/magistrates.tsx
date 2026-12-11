import type { Metadata } from "next";
import Link from "next/link";
import { AreaSentencing } from "@/components/area-sentencing";
import { LineChart } from "@/components/charts";
import { VisitingSection, fullAddress, govukUrl, mapUrl, usefulPhones } from "@/components/court-visit";
import { BarList, Breadcrumbs, DataTable, Figure, Section, StatTile, TrialOutcomeBar } from "@/components/ui";
import { getOpenCourts } from "@/lib/courts";
import { SITE, compareWord, fmtDays, fmtInt, fmtMonths, fmtPct, jsonLd, ordinal, quarterEnd } from "@/lib/format";
import {
  type MagsArea,
  type MagsCourt,
  type Timeliness,
  areaOf,
  courtsInArea,
  getMagsCourts,
  mags,
  magsNational,
  nearest,
  timelinessFor,
} from "@/lib/magistrates";
import { MAGISTRATES_OFFENCES, pfaForLcjb } from "@/lib/sentencing";
import { fitDescription, pageMeta } from "@/lib/seo";
import { SameBuilding } from "@/components/same-building";

/** Phone lines a magistrates' court visitor doesn't need: the building's other jurisdictions. */
const NOT_MAGS = /family|social security|county|civil|crown|mediation|tribunal|probate|divorce|adoption/i;

const nat = magsNational;
/** GOV.UK names can carry double spaces and straight apostrophes. */
const tidyName = (s: string) => s.replace(/\s+/g, " ").replace(/'/g, "’").trim();
const lcjbName = (lcjb: string) => lcjb.replace(/ LCJB$/, "");

export function magsMetadata(c: MagsCourt): Metadata {
  const a = areaOf(c);
  if (c.closed)
    return pageMeta({
      title: `${c.name} (closed)`,
      description: `${c.name} is closed and no longer hears cases. Find the nearest open magistrates’ courts, with their delays and visitor information.`,
      path: `/courts/${c.slug}`,
      siteImage: false,
    });
  return pageMeta({
    title: `${c.name}: delays and visitor info`,
    description: fitDescription(
      `${c.name}: address, phone and opening times.`,
      `${fmtInt(a.caseload.open)} cases waiting in the ${a.name} area (${quarterEnd(a.caseload.asOf)}).`,
      a.trials.ineffectiveRate != null && `${fmtPct(a.trials.ineffectiveRate)} of trials didn’t go ahead as planned.`,
    ),
    path: `/courts/${c.slug}`,
    siteImage: false,
  });
}

type Tone = "good" | "warning" | "critical";
const toneFor = (w: ReturnType<typeof compareWord>): Tone =>
  w === "much worse" ? "critical" : w === "worse" ? "warning" : "good";
const vsNational = (w: ReturnType<typeof compareWord>) =>
  w === "about the same"
    ? "About the national average"
    : `${w[0].toUpperCase()}${w.slice(1)} than the national average`;

function headline(a: MagsArea): string {
  const parts: string[] = [];
  const b = a.caseload.backlogMonths;
  const nb = nat.caseload.backlogMonths;
  if (b != null && nb != null) {
    const w = compareWord(b, nb);
    parts.push(
      w === "about the same"
        ? "The queue of cases in this area is close to the national average"
        : w.includes("worse")
          ? `Cases in this area face a ${w === "much worse" ? "much " : ""}longer queue than average`
          : `Cases in this area face a ${w === "much better" ? "much " : ""}shorter queue than average`,
    );
  }
  const r = a.trials.ineffectiveRate;
  const nr = nat.trials.ineffectiveRate;
  if (r != null && nr && a.trials.listed >= 100) {
    const w = compareWord(r, nr);
    parts.push(
      w.includes("worse")
        ? "and trials are more likely than average not to go ahead on the day"
        : w === "about the same"
          ? "and trials go ahead about as often as elsewhere"
          : "and trials are more likely than average to go ahead as planned",
    );
  }
  return parts.length ? parts.join(", ") + "." : "";
}

function faqs(c: MagsCourt, a: MagsArea, tl: Timeliness | undefined, area: string) {
  const list: { q: string; a: string }[] = [];
  if (tl?.all)
    list.push({
      q: `How long do cases take at ${c.name}?`,
      a: `Timings are published for the ${area} area as a whole. For cases completed there in the quarter to the ${quarterEnd(tl.asOf!)}, half took longer than ${fmtDays(tl.all.chargeToCompletion)} from charge to completion (England and Wales: ${fmtDays(nat.timeliness.all?.chargeToCompletion)}).${
        tl.notGuilty
          ? ` Where the defendant pleaded not guilty and the case went to trial, the typical time was ${fmtDays(tl.notGuilty.chargeToCompletion)}.`
          : ""
      } Your own case could be quicker or slower.`,
    });
  list.push({
    q: `How many cases are waiting in this area?`,
    a: `At the ${quarterEnd(a.caseload.asOf)} there were ${fmtInt(a.caseload.open)} open cases needing a hearing across the magistrates’ courts in the ${a.name} local justice area, according to Ministry of Justice statistics${
      a.caseload.backlogMonths != null && nat.caseload.backlogMonths != null
        ? `: about ${fmtMonths(a.caseload.backlogMonths)} of new cases at last year’s rate (national average: ${fmtMonths(nat.caseload.backlogMonths)})`
        : ""
    }. A further ${fmtInt(a.caseload.sjpOpen)} Single Justice Procedure cases were open; those are decided on paper without a hearing.`,
  });
  if (a.trials.ineffectiveRate != null)
    list.push({
      q: `Will my trial go ahead on the day?`,
      a: `From ${a.trials.period}, ${fmtPct(a.trials.effectiveRate)} of trials listed in the ${a.name} area went ahead as planned and ${fmtPct(a.trials.ineffectiveRate)} were "ineffective": they could not start on the day and had to be re-listed. The rest "cracked", usually because of a late guilty plea or the prosecution dropping the case.`,
    });
  list.push({
    q: `What is the Single Justice Procedure?`,
    a: `Many minor offences, such as speeding, no TV licence or fare evasion, are dealt with by a single magistrate on paper, without a hearing. If you get a Single Justice Procedure notice you can plead guilty or not guilty online or by post. If you plead not guilty, or ask for a hearing, your case is listed at a magistrates’ court.`,
  });
  list.push({
    q: `How do I find out who is in court today at ${c.name}?`,
    a: `HM Courts & Tribunals Service publishes daily hearing lists on its Court and Tribunal Hearings service, usually the afternoon before. Lists can change at short notice, so always check your court letter or contact the court.`,
  });
  if (c.address.postcode) list.push({ q: `Where is ${c.name}?`, a: `${fullAddress(c)}.` });
  return list;
}

/** Area against England and Wales, as two thin bars per measure. */
function TimeCompare({ rows }: { rows: { label: string; here: number; ew: number }[] }) {
  const max = Math.max(...rows.flatMap((r) => [r.here, r.ew]), 1);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-2.5 w-4 rounded-sm bg-[var(--series-1)]" />
          This area
        </span>
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className="h-2.5 w-4 rounded-sm bg-ink-3/45" />
          England and Wales
        </span>
      </div>
      {rows.map((r) => (
        <div key={r.label}>
          <div className="text-sm font-medium">{r.label}</div>
          <div className="mt-2 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 text-sm tabular">
            <div className="h-3 rounded-sm bg-[var(--series-1)]" style={{ width: `${(r.here / max) * 100}%` }} />
            <span className="w-20 whitespace-nowrap text-right font-semibold">{Math.round(r.here)} days</span>
            <div className="h-3 rounded-sm bg-ink-3/45" style={{ width: `${(r.ew / max) * 100}%` }} />
            <span className="w-20 whitespace-nowrap text-right text-ink-2">{Math.round(r.ew)} days</span>
          </div>
        </div>
      ))}
    </div>
  );
}

/** A court GOV.UK lists as closed: say so plainly and send people to open courts nearby. */
function ClosedMagsCourt({ c }: { c: MagsCourt }) {
  const nearby = nearest(c, getMagsCourts(), 4);
  const address = fullAddress(c);
  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <Breadcrumbs items={[{ href: "/magistrates-courts", label: "Magistrates’ courts" }, { label: c.name }]} />
      <header className="mt-6">
        <p className="eyebrow">Magistrates’ court · {areaOf(c).region} · Closed</p>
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
        <Section title="Open magistrates’ courts nearby">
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

export function MagistratesCourtPage({ c }: { c: MagsCourt }) {
  if (c.closed) return <ClosedMagsCourt c={c} />;
  const a = areaOf(c);
  const cl = a.caseload;
  const t = a.trials;
  const tl = timelinessFor(a.lcjb);
  const tlArea = lcjbName(a.lcjb);
  const siblings = courtsInArea(c.lja).filter((x) => x.slug !== c.slug);
  const backlogWord =
    cl.backlogMonths != null && nat.caseload.backlogMonths != null
      ? compareWord(cl.backlogMonths, nat.caseload.backlogMonths)
      : null;
  const trialWord =
    t.ineffectiveRate != null && t.listed >= 100 && nat.trials.ineffectiveRate
      ? compareWord(t.ineffectiveRate, nat.trials.ineffectiveRate)
      : null;
  const openChange = cl.openYearAgo ? (cl.open - cl.openYearAgo) / cl.openYearAgo : null;
  const nearbyMags = nearest(c, getMagsCourts(), 4);
  const nearbyCrown = nearest(c, getOpenCourts(), 2);
  const qa = faqs(c, a, tl, tlArea);
  const pfa = pfaForLcjb(a.lcjb);
  const phones = usefulPhones(c.phones, NOT_MAGS);
  const enquiries = phones.find((p) => /enquir/i.test(p.label)) ?? phones[0];
  const govuk = govukUrl(c);
  const map = mapUrl(c);
  const lead = headline(a);
  const timeRows = [
    tl?.all && nat.timeliness.all
      ? {
          label: "All cases with a hearing: charge to completion",
          here: tl.all.chargeToCompletion,
          ew: nat.timeliness.all.chargeToCompletion,
        }
      : null,
    tl?.notGuilty && nat.timeliness.notGuilty
      ? {
          label: "Not guilty pleas that went to trial: charge to completion",
          here: tl.notGuilty.chargeToCompletion,
          ew: nat.timeliness.notGuilty.chargeToCompletion,
        }
      : null,
    tl?.all && nat.timeliness.all
      ? {
          label: "All cases with a hearing: offence to completion",
          here: tl.all.offenceToCompletion,
          ew: nat.timeliness.all.offenceToCompletion,
        }
      : null,
  ].filter((r) => r != null);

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
        { "@type": "ListItem", position: 1, name: "Magistrates’ courts", item: `${SITE.url}/magistrates-courts` },
        { "@type": "ListItem", position: 2, name: c.name, item: `${SITE.url}/courts/${c.slug}` },
      ],
    },
  ];

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Breadcrumbs items={[{ href: "/magistrates-courts", label: "Magistrates’ courts" }, { label: c.name }]} />

      <header className="mt-6">
        <p className="eyebrow">
          Magistrates’ court · {a.region} · {a.name}
        </p>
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

      <p className="mt-6 max-w-3xl rounded-lg border border-rule bg-surface px-4 py-3 text-sm text-ink-2 shadow-soft">
        Magistrates’ court figures are published for each local justice area, not for each building.{" "}
        {siblings.length > 0 ? (
          <>
            The figures below cover the {a.name} area, which also includes{" "}
            {siblings.map((s, i) => (
              <span key={s.slug}>
                {i > 0 && (i === siblings.length - 1 ? " and " : ", ")}
                <Link href={`/courts/${s.slug}`} className="link">
                  {s.name}
                </Link>
              </span>
            ))}
            .
          </>
        ) : (
          <>The figures below cover the {a.name} area, where this is the only magistrates’ court.</>
        )}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Cases waiting for a hearing"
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
              ? `${ordinal(cl.backlogRank)} longest of ${mags.rankedAreas.backlog} areas · national ${nat.caseload.backlogMonths?.toFixed(1)}`
              : undefined
          }
        />
        <StatTile
          label="Trials that didn’t go ahead"
          value={fmtPct(t.ineffectiveRate)}
          status={trialWord ? { tone: toneFor(trialWord), text: vsNational(trialWord) } : undefined}
          note={
            t.ineffectiveRank
              ? `${ordinal(t.ineffectiveRank)} worst of ${mags.rankedAreas.trials} areas · national ${fmtPct(nat.trials.ineffectiveRate)}`
              : `Too few trials to rank (${fmtInt(t.listed)})`
          }
        />
        <StatTile
          label="Charge to completion, typical"
          value={tl?.all ? `${Math.round(tl.all.chargeToCompletion)} days` : "–"}
          note={`Median in ${tlArea} · national ${nat.timeliness.all ? Math.round(nat.timeliness.all.chargeToCompletion) : "–"} days`}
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
                  compares the queue with how fast new cases arrive. The {fmtInt(cl.open)} cases waiting for a hearing
                  are about {Math.round(cl.backlogMonths)} months’ worth of new cases at the area’s recent rate. It
                  measures the size of the queue, not how long any one case will take.
                </dd>
              </div>
            )}
            {tl?.all && (
              <div>
                <dt className="inline font-medium text-ink">Charge to completion </dt>
                <dd className="inline">
                  is the total time for cases that have finished. Half the cases completed in {tlArea} in the quarter to
                  the {quarterEnd(tl.asOf ?? cl.asOf)} took more than {Math.round(tl.all.chargeToCompletion)} days from
                  the defendant being charged to the end of the case. It only counts finished cases, so cases still in
                  the queue aren’t included.
                </dd>
              </div>
            )}
            {t.ineffectiveRate != null && t.listed > 0 && (
              <div>
                <dt className="inline font-medium text-ink">Trials that didn’t go ahead </dt>
                <dd className="inline">
                  counts trials that were listed for a day but couldn’t start, and had to be moved to a later date. Of
                  the {fmtInt(t.listed)} trials listed in the area from {t.period}, {fmtInt(t.ineffective)} didn’t go
                  ahead.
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

      {timeRows.length > 0 && (
        <Section id="timeliness" title="How long cases take">
          <p className="max-w-3xl text-ink-2">
            Typical (median) time for cases completed in {tlArea} in the quarter to the {quarterEnd(tl!.asOf!)}, from
            when the defendant was charged, or from the offence itself, to the end of the case. Cases decided on paper
            under the Single Justice Procedure are left out.
          </p>
          <div className="mt-5 max-w-3xl rounded-lg border border-rule bg-surface p-4 sm:p-5">
            <TimeCompare rows={timeRows} />
          </div>
        </Section>
      )}

      <Section id="backlog" title="How many cases are waiting">
        <p className="max-w-3xl text-ink-2">
          Open cases needing a hearing at the end of each quarter, across the {a.name} area. Over the last 12 months its
          courts received {fmtInt(cl.receipts12m)} cases and completed {fmtInt(cl.disposals12m)}
          {cl.disposals12m < cl.receipts12m ? ", so the queue grew." : ", so the queue shrank."} Another{" "}
          {fmtInt(cl.sjpOpen)} Single Justice Procedure cases were open, decided on paper without a hearing.
        </p>
        <div className="mt-5">
          <Figure
            title="Open cases at the end of each quarter"
            table={
              <DataTable
                caption={`Cases received, completed and open in the ${a.name} area by quarter`}
                head={["Quarter", "Received", "Completed", "Open at end"]}
                rows={cl.series.map((p) => [p.q, p.receipts, p.disposals, p.open])}
              />
            }
          >
            <LineChart
              title={`Open cases in the ${a.name} area by quarter`}
              points={cl.series.map((p) => ({ label: p.q, value: p.open }))}
            />
          </Figure>
        </div>
        {cl.openByType.length > 0 && (
          <div className="mt-8">
            <h3 className="mb-3 font-semibold">What the waiting cases are</h3>
            <BarList items={cl.openByType.map((o) => ({ label: o.type, count: o.open }))} />
          </div>
        )}
      </Section>

      <Section id="trials" title="Will a trial go ahead on the day?">
        <p className="max-w-3xl text-ink-2">
          What happened to the {fmtInt(t.listed)} trials listed in the {a.name} area from {t.period}.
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
      </Section>

      <VisitingSection c={c} phones={phones} />

      {pfa && <AreaSentencing pfa={pfa} courtName={c.name} slugs={MAGISTRATES_OFFENCES} kind="magistrates" />}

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

      {nearbyMags.length > 0 && (
        <Section title="Nearby courts">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...nearbyMags.slice(0, 4), ...nearbyCrown].map(({ court: n, km }) => (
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

      <p className="mt-12 text-sm text-ink-3">
        Source:{" "}
        <a className="link" href={mags.source.url}>
          Ministry of Justice, Criminal court statistics quarterly
        </a>{" "}
        (caseload to {quarterEnd(cl.asOf)}; trials {t.period}; timeliness by local criminal justice board area). Cases
        waiting exclude the Single Justice Procedure. &ldquo;Months of cases waiting&rdquo; is open cases divided by the
        average number of new cases a month over the last year.{" "}
        <Link className="link" href="/about-the-data">
          How we calculate this
        </Link>
        .
      </p>
    </article>
  );
}

/** MoJ reason labels: "Prosecution not ready-other" -> "Prosecution not ready: other". */
function tidyReason(r: string): string {
  return r
    .replace(/\s+-\s+/, ": ")
    .replace(/-other\b/i, ": other")
    .replace(/\s+/g, " ")
    .trim();
}
