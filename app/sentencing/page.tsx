import type { Metadata } from "next";
import Link from "next/link";
import { LineChart } from "@/components/charts";
import { Breadcrumbs, DataTable, Figure, Section, StatTile } from "@/components/ui";
import { SITE, fmtInt, fmtPct, jsonLd } from "@/lib/format";
import { GROUPS, fmtGbp, fmtTerm, getOffences, sentencing } from "@/lib/sentencing";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Sentencing statistics by offence",
  description: `What sentences people get in England and Wales: chance of prison, sentence length, fines and driving bans, by offence. Ministry of Justice figures to ${sentencing.latestLabel.split(" to ")[1]}.`,
  path: "/sentencing",
});

export default function SentencingIndex() {
  const offences = getOffences();
  const nat = sentencing.national;
  const cur = nat[nat.length - 1];
  const pct = (r: number | null) => fmtPct(r, r != null && r > 0 && r < 0.01 ? 1 : 0);
  const ld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "Sentencing statistics by offence",
    itemListElement: offences.map((o, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: o.name,
      url: `${SITE.url}/sentencing/${o.slug}`,
    })),
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(ld) }} />
      <Breadcrumbs items={[{ label: "Sentencing" }]} />
      <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
        What sentences do people get?
      </h1>
      <p className="mt-3 max-w-3xl text-lg text-ink-2">
        Official figures for every person sentenced in England and Wales, offence by offence: how many went to prison,
        for how long, how much they were fined and, for driving offences, how many were banned. From{" "}
        {sentencing.latestLabel}. To see the ranges courts work within, read our guide to{" "}
        <Link href="/sentencing-guidelines" className="link">
          sentencing guidelines
        </Link>
        .
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatTile label="People sentenced, all offences" value={fmtInt(cur.sentenced)} note={cur.label} />
        <StatTile label="Sent straight to prison" value={pct(cur.custodyRate)} note="Most sentences are fines" />
        <StatTile
          label="Average prison sentence"
          value={fmtTerm(cur.avgCustodyMonths)}
          note="Length given, not time served"
        />
      </div>

      {GROUPS.map((g) => {
        const list = offences.filter((o) => o.group === g);
        if (!list.length) return null;
        return (
          <Section key={g} id={g.toLowerCase().replace(/[^a-z]+/g, "-")} title={g}>
            <ul className="divide-y divide-rule border-y border-rule sm:hidden">
              {list.map((o) => {
                const l = o.latest;
                const custody = l.outcomes.find((x) => x.key === "custody")?.count ?? 0;
                const fines = l.outcomes.find((x) => x.key === "fine")?.count ?? 0;
                return (
                  <li key={o.slug}>
                    <Link href={`/sentencing/${o.slug}`} className="block py-3">
                      <span className="font-medium underline decoration-ribbon decoration-[1.5px] underline-offset-[3px]">
                        {o.name}
                      </span>
                      <span className="mt-1 block text-sm text-ink-2 tabular">
                        {pct(l.custodyRate)} to prison
                        {custody >= 20 &&
                          ` · ${l.avgCustodyMonths != null ? fmtTerm(l.avgCustodyMonths) : "life"} average`}
                        {fines >= 20 && ` · ${fmtGbp(l.avgFine)} average fine`}
                      </span>
                      <span className="mt-0.5 block text-xs text-ink-3 tabular">{fmtInt(l.sentenced)} sentenced</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto rounded-lg border border-rule bg-surface sm:block">
              <table className="w-full min-w-[40rem] table-fixed border-collapse text-sm tabular">
                <colgroup>
                  <col className="w-[40%]" />
                  <col />
                  <col />
                  <col className="w-[22%]" />
                  <col />
                </colgroup>
                <thead>
                  <tr className="text-left text-ink-2">
                    <th className="border-b border-rule px-3 py-2 font-medium">Offence</th>
                    <th className="border-b border-rule px-3 py-2 text-right font-medium">Sentenced</th>
                    <th className="border-b border-rule px-3 py-2 text-right font-medium">Sent to prison</th>
                    <th className="border-b border-rule px-3 py-2 text-right font-medium">Average prison sentence</th>
                    <th className="border-b border-rule px-3 py-2 text-right font-medium">Average fine</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((o) => {
                    const l = o.latest;
                    const custody = l.outcomes.find((x) => x.key === "custody")?.count ?? 0;
                    const fines = l.outcomes.find((x) => x.key === "fine")?.count ?? 0;
                    return (
                      <tr key={o.slug}>
                        <td className="border-b border-rule px-3 py-2">
                          <Link href={`/sentencing/${o.slug}`} className="link">
                            {o.name}
                          </Link>
                        </td>
                        <td className="border-b border-rule px-3 py-2 text-right">{fmtInt(l.sentenced)}</td>
                        <td className="border-b border-rule px-3 py-2 text-right">{pct(l.custodyRate)}</td>
                        <td className="border-b border-rule px-3 py-2 text-right">
                          {custody >= 20 ? (l.avgCustodyMonths != null ? fmtTerm(l.avgCustodyMonths) : "Life") : "–"}
                        </td>
                        <td className="border-b border-rule px-3 py-2 text-right">
                          {fines >= 20 ? fmtGbp(l.avgFine) : "–"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Section>
        );
      })}

      <Section id="trend" title={`Prison sentences have got longer since ${nat[0].year}`}>
        <p className="mb-4 max-w-3xl text-ink-2">
          Average length of immediate prison sentences across all offences, by year ending June.
        </p>
        <div className="max-w-2xl">
          <Figure
            title="Average prison sentence, all offences"
            table={
              <DataTable
                caption="All offences by year"
                head={["Year", "Sentenced", "Sent to prison", "Average prison sentence"]}
                rows={nat.map((n) => [n.label, n.sentenced, pct(n.custodyRate), fmtTerm(n.avgCustodyMonths)])}
              />
            }
          >
            <LineChart
              title="Average prison sentence in England and Wales, months, by year ending June"
              format="months"
              points={nat
                .filter((n) => n.avgCustodyMonths != null)
                .map((n) => ({ label: String(n.year), value: n.avgCustodyMonths! }))}
            />
          </Figure>
        </div>
      </Section>

      <p className="mt-12 text-sm text-ink-3">
        Source:{" "}
        <a className="link" href={sentencing.source.url}>
          Ministry of Justice, Criminal Justice System statistics
        </a>{" "}
        (Outcomes by Offence). People only; companies excluded. &ldquo;Sent straight to prison&rdquo; means immediate
        custody, not suspended sentences. This is general information, not legal advice.
      </p>
    </div>
  );
}
