import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, Section } from "@/components/ui";
import { SITE, fmtPct, jsonLd } from "@/lib/format";
import { FINE_BANDS, FINE_LEVELS, explainMaximum, getGuideline, guidelines } from "@/lib/guidelines";
import { GROUPS, getOffences, sentencing } from "@/lib/sentencing";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Sentencing guidelines for magistrates’ and Crown Courts",
  description:
    "Sentencing guideline ranges for ABH, drink driving, theft and 30+ offences, magistrates’ fine bands and guilty plea discounts, with the sentences courts gave.",
  path: "/sentencing-guidelines",
});

const th = "border-b border-rule px-3 py-2 text-left align-bottom font-medium text-ink-2";
const td = "border-b border-rule px-3 py-2 align-top";

const STEPS: [string, string][] = [
  [
    "Decide the category",
    "The court looks at the offender’s culpability (how blameworthy they were: planning, use of a weapon, their role) and the harm caused or risked. Together these place the offence in a category.",
  ],
  [
    "Find the starting point",
    "Each category has a starting point and a range in the guideline. The starting point assumes a single offence by an adult with no previous convictions, after a trial.",
  ],
  [
    "Adjust for aggravating and mitigating factors",
    "Previous convictions, offending on bail or targeting a vulnerable victim push the sentence up. Genuine remorse, good character, age or ill health can bring it down, usually within the category range.",
  ],
  [
    "Reduce for a guilty plea",
    "Pleading guilty at the first opportunity cuts the sentence by a third. The discount falls to a quarter after that, and to a tenth on the first day of trial.",
  ],
  [
    "Check the total and add other orders",
    "For several offences the court makes sure the overall sentence is fair. It then adds orders such as compensation, a driving ban, costs and the victim surcharge.",
  ],
];

const COMMUNITY: [string, string, string[]][] = [
  [
    "Low",
    "Offences that only just cross the community order threshold",
    ["40 – 80 hours of unpaid work", "Curfew of up to 16 hours a day for up to 4 weeks"],
  ],
  [
    "Medium",
    "Past the community order threshold, but not the custody threshold",
    ["80 – 150 hours of unpaid work", "Curfew of up to 16 hours a day for up to 6 months"],
  ],
  [
    "High",
    "Just below the custody threshold, or above it where a community order is more suitable",
    ["150 – 300 hours of unpaid work", "Curfew of up to 20 hours a day for up to 24 months"],
  ],
];

const FAQ: { q: string; a: string }[] = [
  {
    q: "What are sentencing guidelines?",
    a: "Sentencing guidelines are published by the Sentencing Council for England and Wales. For each offence they set out how to judge its seriousness and give a starting point and range for the sentence. Courts must follow them unless it would be contrary to the interests of justice.",
  },
  {
    q: "Do magistrates use different sentencing guidelines?",
    a: "Magistrates’ courts and the Crown Court use the same offence guidelines. Magistrates have a shorter list of the offences they deal with most often, and lower sentencing powers: up to 12 months’ custody for a single either-way offence and 6 months for a summary-only offence. If the right sentence is higher, they send the case to the Crown Court.",
  },
  {
    q: "What is the sentencing guideline for ABH?",
    a: (() => {
      const g = getGuideline("actual-bodily-harm");
      return g
        ? `Assault occasioning actual bodily harm has a maximum of ${g.maximum}. The guideline range is ${g.offenceRange.toLowerCase()}, with starting points from a medium level community order for the least serious cases to 2 years 6 months’ custody for the most serious.`
        : "";
    })(),
  },
  {
    q: "How are fines worked out?",
    a: "Most fines are set as a band, which is a percentage of the offender’s weekly income after tax and benefits. Band A is 50% of weekly income, band C is 150% and band F is 600%. The court can move within the band for aggravating and mitigating factors, then reduces it for a guilty plea.",
  },
  {
    q: "How much do you get off for pleading guilty?",
    a: "A third off the sentence for pleading guilty at the first opportunity, usually the first hearing. After that, a quarter, falling to a tenth on the first day of trial. Murder has its own rules for the minimum term.",
  },
];

export default function SentencingGuidelinesPage() {
  const offences = getOffences();
  const url = `${SITE.url}/sentencing-guidelines`;
  const pct = (r: number | null) => fmtPct(r, r != null && r > 0 && r < 0.01 ? 1 : 0);
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Sentencing", item: `${SITE.url}/sentencing` },
        { "@type": "ListItem", position: 2, name: "Sentencing guidelines", item: url },
      ],
    },
  ];

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Breadcrumbs items={[{ href: "/sentencing", label: "Sentencing" }, { label: "Sentencing guidelines" }]} />
      <header className="mt-6">
        <p className="eyebrow">Sentencing · Guidelines</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
          Sentencing guidelines: how courts decide a sentence
        </h1>
        <p className="mt-3 max-w-3xl text-lg text-ink-2">
          Magistrates and judges in England and Wales must follow the Sentencing Council’s guidelines. This page sets
          out the steps a court follows, the guideline range for {offences.filter((o) => getGuideline(o.slug)).length}{" "}
          common offences and the sentences courts gave from {sentencing.latestLabel}.
        </p>
      </header>

      <Section id="steps" title="How a sentence is worked out">
        <ol className="grid max-w-4xl gap-4 sm:grid-cols-2">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="rounded-lg border border-rule bg-surface p-4 shadow-soft">
              <div className="flex items-baseline gap-2">
                <span className="font-serif text-2xl font-semibold text-ribbon tabular">{i + 1}</span>
                <h3 className="font-semibold">{title}</h3>
              </div>
              <p className="mt-1 text-sm text-ink-2">{body}</p>
            </li>
          ))}
        </ol>
      </Section>

      <Section id="offences" title="Guideline ranges by offence">
        <p className="mb-4 max-w-3xl text-ink-2">
          The maximum is set by law. The guideline range covers almost all cases of a single offence, before any guilty
          plea reduction. The last column is the share of people sent straight to prison, which is lower than the ranges
          suggest because most cases fall in the lower categories and most people plead guilty.
        </p>
        {GROUPS.map((grp) => {
          const list = offences.filter((o) => o.group === grp && getGuideline(o.slug));
          if (!list.length) return null;
          return (
            <div key={grp} className="mt-6">
              <h3 className="font-semibold">{grp}</h3>
              <div className="mt-2 overflow-x-auto rounded-lg border border-rule bg-surface">
                <table className="w-full min-w-[44rem] table-fixed border-collapse text-sm">
                  <colgroup>
                    <col className="w-[24%]" />
                    <col className="w-[30%]" />
                    <col className="w-[30%]" />
                    <col />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col" className={th}>
                        Offence
                      </th>
                      <th scope="col" className={th}>
                        Maximum
                      </th>
                      <th scope="col" className={th}>
                        Guideline range
                      </th>
                      <th scope="col" className={`${th} text-right`}>
                        Sent to prison
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((o) => {
                      const g = getGuideline(o.slug)!;
                      return (
                        <tr key={o.slug}>
                          <th scope="row" className={`${td} text-left font-normal`}>
                            <Link href={`/sentencing/${o.slug}#guideline`} className="link">
                              {o.name}
                            </Link>
                          </th>
                          <td className={td}>{explainMaximum(g.maximum)}</td>
                          <td className={td}>{g.offenceRange}</td>
                          <td className={`${td} text-right tabular`}>{pct(o.latest.custodyRate)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </Section>

      <Section id="magistrates" title="Magistrates’ court sentencing guidelines">
        <div className="max-w-3xl space-y-3 text-ink-2">
          <p>
            Over nine in ten criminal cases are dealt with in a{" "}
            <Link href="/magistrates-courts" className="link">
              magistrates’ court
            </Link>
            . Magistrates use the same offence guidelines as the Crown Court, but they can give at most 12 months’
            custody for a single either-way offence, or 6 months for a summary-only offence such as common assault or
            drink driving. Where the guideline points to a longer sentence they send the case to the Crown Court.
          </p>
          <p>Most sentences in the magistrates’ court are fines, community orders or discharges.</p>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="font-semibold">Fine bands</h3>
            <p className="mt-1 text-sm text-ink-2">Share of the offender’s relevant weekly income.</p>
            <div className="mt-3 overflow-x-auto rounded-lg border border-rule bg-surface">
              <table className="w-full border-collapse text-sm tabular">
                <caption className="sr-only">Fine bands as a percentage of relevant weekly income</caption>
                <thead>
                  <tr>
                    <th scope="col" className={th}>
                      Band
                    </th>
                    <th scope="col" className={`${th} text-right`}>
                      Starting point
                    </th>
                    <th scope="col" className={`${th} text-right`}>
                      Range
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {FINE_BANDS.map((b) => (
                    <tr key={b.band}>
                      <th scope="row" className={`${td} text-left font-medium`}>
                        Band {b.band}
                      </th>
                      <td className={`${td} whitespace-nowrap text-right`}>{b.start}</td>
                      <td className={`${td} whitespace-nowrap text-right`}>{b.range}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-2 text-sm text-ink-3">
              Some offences have a fixed maximum on the standard scale:{" "}
              {FINE_LEVELS.map(([l, v]) => `${l.toLowerCase()} ${v.toLowerCase()}`).join(", ")}.
            </p>
          </div>
          <div>
            <h3 className="font-semibold">Community order levels</h3>
            <p className="mt-1 text-sm text-ink-2">Examples of one punitive requirement at each level.</p>
            <ul className="mt-3 divide-y divide-rule rounded-lg border border-rule bg-surface">
              {COMMUNITY.map(([level, when, ex]) => (
                <li key={level} className="p-3 text-sm">
                  <div className="font-semibold">{level} level</div>
                  <div className="text-ink-2">{when}</div>
                  <ul className="mt-1 list-disc pl-5 text-ink-2">
                    {ex.map((e) => (
                      <li key={e}>{e}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      <Section id="guilty-plea" title="Reduction for a guilty plea">
        <div className="max-w-xl overflow-x-auto rounded-lg border border-rule bg-surface">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Guilty plea reduction by stage</caption>
            <thead>
              <tr>
                <th scope="col" className={th}>
                  When the guilty plea is made
                </th>
                <th scope="col" className={`${th} text-right`}>
                  Reduction
                </th>
              </tr>
            </thead>
            <tbody>
              {[
                ["At the first stage of proceedings", "One third"],
                ["After the first stage", "One quarter"],
                ["On the first day of trial", "One tenth"],
              ].map(([w, r]) => (
                <tr key={w}>
                  <th scope="row" className={`${td} text-left font-normal`}>
                    {w}
                  </th>
                  <td className={`${td} text-right font-semibold`}>{r}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 max-w-3xl text-sm text-ink-2">
          The reduction can fall further, to nothing, during a trial. It can also change the type of sentence, for
          example from custody to a community order.
        </p>
      </Section>

      <Section id="faq" title="Common questions">
        <div className="max-w-3xl space-y-5">
          {FAQ.map((f) => (
            <div key={f.q}>
              <h3 className="font-semibold">{f.q}</h3>
              <p className="mt-1 text-ink-2">{f.a}</p>
            </div>
          ))}
        </div>
      </Section>

      <p className="mt-12 max-w-3xl text-sm text-ink-3">
        Guidelines summarised from the{" "}
        <a className="link" href={guidelines.source.url}>
          {guidelines.source.name}
        </a>{" "}
        and reproduced under the {guidelines.source.licence}. This is a summary, not legal advice: the full guidelines
        list the factors courts weigh. Sentencing figures from the Ministry of Justice, {sentencing.latestLabel}. If you
        are facing a charge, get advice from a solicitor.
      </p>
    </article>
  );
}
