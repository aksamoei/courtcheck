import type { Metadata } from "next";
import Link from "next/link";
import { Section } from "@/components/ui";
import { getCountyCourt } from "@/lib/county";
import { areaLabel, courtsByArea, family } from "@/lib/family";
import { fmtInt, fmtPct, quarterEnd } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Family courts in England and Wales: how long cases take",
  description:
    "How long child arrangements and care cases take in each family court area of England and Wales, with links to every court that hears them.",
  path: "/family-courts",
});

const wk = (n: number | undefined) => (n == null ? "–" : Math.round(n).toString());

function CourtLinks({ slugs }: { slugs: string[] }) {
  const courts = slugs
    .map((s) => getCountyCourt(s))
    .filter((c) => c != null)
    .sort((a, b) => a.place.localeCompare(b.place));
  return (
    <>
      {courts.map((c, i) => (
        <span key={c.slug}>
          {i > 0 && ", "}
          <Link href={`/courts/${c.slug}`} className="link">
            {c.place}
          </Link>
        </span>
      ))}
    </>
  );
}

export default function FamilyCourts() {
  const nat = family.national;
  const byArea = courtsByArea();
  const areas = Object.entries(family.areas).sort(
    ([, a], [, b]) => (b.childArrangements?.weeks ?? -1) - (a.childArrangements?.weeks ?? -1),
  );
  const regional = Object.entries(family.courts)
    .filter(([, m]) => m.kind === "region")
    .reduce<Record<string, string[]>>((acc, [slug, m]) => ((acc[m.name] ??= []).push(slug), acc), {});
  const th = "border-b border-rule px-3 py-2 text-right font-medium";
  const td = "border-b border-rule px-3 py-2 text-right";
  const tile = (label: string, value: string, note: string) => (
    <div className="border-t-2 border-ink pt-3">
      <div className="text-sm font-medium text-ink-2">{label}</div>
      <div className="mt-1 font-serif text-[2.6rem] font-medium leading-none tracking-tight tabular">{value}</div>
      <div className="mt-2 text-sm text-ink-2">{note}</div>
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">Family courts</h1>
      <p className="mt-3 max-w-3xl text-ink-2">
        The family court deals with arrangements for children when parents separate, with councils’ applications to take
        children into care, and with divorce. How long a children’s case takes depends a lot on where you live. Figures
        are for cases that finished from {family.period}. Source:{" "}
        <a className="link" href={family.source.url}>
          Ministry of Justice
        </a>
        .
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {nat.childArrangements &&
          tile(
            "Child arrangements cases: average length",
            `${wk(nat.childArrangements.weeks)} weeks`,
            "England and Wales",
          )}
        {nat.childArrangements &&
          tile(
            "Finished within 26 weeks",
            fmtPct(nat.childArrangements.within26),
            "Child arrangements cases, England and Wales",
          )}
        {nat.care && tile("Care cases: average length", `${wk(nat.care.weeks)} weeks`, "England and Wales")}
        {nat.openChildArrangements &&
          tile(
            "Open child arrangements cases over a year old",
            fmtPct(nat.openChildArrangements.overYearShare),
            `${fmtInt(nat.openChildArrangements.overYear)} of ${fmtInt(nat.openChildArrangements.open)} open cases`,
          )}
      </div>

      <Section id="areas" title="Areas compared">
        <p className="max-w-3xl text-ink-2">
          Family court figures are published for {areas.length} areas, each led by a Designated Family Judge. Sorted by
          the average length of child arrangements cases, from application to the end of the case: usually separated
          parents who can’t agree who a child lives with or spends time with. Care cases are brought by councils to
          protect a child.
        </p>
        <p className="mt-6 flex items-baseline justify-between gap-4 bg-accent-soft px-3 py-2.5 font-semibold sm:hidden">
          <span>England and Wales</span>
          <span className="tabular">{wk(nat.childArrangements?.weeks)} weeks</span>
        </p>
        <ol className="divide-y divide-rule border-b border-rule sm:hidden">
          {areas.map(([name, a]) => (
            <li key={name} className="flex items-baseline justify-between gap-4 py-3">
              <span>
                <span className="font-medium">{areaLabel(name)}</span>
                <span className="mt-0.5 block text-sm text-ink-2 tabular">
                  {a.childArrangements && `${fmtPct(a.childArrangements.within26)} within 26 weeks`}
                  {a.care && ` · care ${wk(a.care.weeks)} weeks`}
                </span>
                {byArea[name] && (
                  <span className="mt-0.5 block text-sm">
                    <CourtLinks slugs={byArea[name]} />
                  </span>
                )}
              </span>
              <span className="shrink-0 text-right">
                <span className="font-serif text-xl font-semibold tabular">{wk(a.childArrangements?.weeks)}</span>
                <span className="block text-xs text-ink-3">weeks</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 hidden overflow-x-auto rounded-lg border border-rule bg-surface sm:block">
          <table className="w-full border-collapse text-sm tabular">
            <thead>
              <tr className="text-left text-ink-2">
                <th className="border-b border-rule px-3 py-2 font-medium">Area</th>
                <th className="border-b border-rule px-3 py-2 font-medium">County courts</th>
                <th className={th}>Child arrangements (weeks)</th>
                <th className={th}>Within 26 weeks</th>
                <th className={th}>Care (weeks)</th>
                <th className={th}>Open over a year</th>
              </tr>
            </thead>
            <tbody>
              <tr className="bg-accent-soft font-semibold">
                <td className="border-b border-rule px-3 py-2">England and Wales</td>
                <td className="border-b border-rule px-3 py-2" />
                <td className={td}>{wk(nat.childArrangements?.weeks)}</td>
                <td className={td}>{nat.childArrangements ? fmtPct(nat.childArrangements.within26) : "–"}</td>
                <td className={td}>{wk(nat.care?.weeks)}</td>
                <td className={td}>
                  {nat.openChildArrangements ? fmtPct(nat.openChildArrangements.overYearShare) : "–"}
                </td>
              </tr>
              {areas.map(([name, a]) => (
                <tr key={name}>
                  <td className="border-b border-rule px-3 py-2">{areaLabel(name)}</td>
                  <td className="border-b border-rule px-3 py-2 font-sans">
                    {byArea[name] ? <CourtLinks slugs={byArea[name]} /> : <span className="text-ink-3">–</span>}
                  </td>
                  <td className={td}>{wk(a.childArrangements?.weeks)}</td>
                  <td className={td}>{a.childArrangements ? fmtPct(a.childArrangements.within26) : "–"}</td>
                  <td className={td}>{wk(a.care?.weeks)}</td>
                  <td className={td}>
                    {a.openChildArrangements ? fmtPct(a.openChildArrangements.overYearShare) : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-ink-3">
          &ldquo;–&rdquo; means fewer than {family.minimums.care} care cases finished in the year: too few for a
          reliable average. &ldquo;Open over a year&rdquo; is the share of open child arrangements cases at the{" "}
          {nat.openChildArrangements ? quarterEnd(nat.openChildArrangements.asOf) : "latest quarter"} that had been
          running for more than a year.
        </p>
      </Section>

      {Object.keys(regional).length > 0 && (
        <Section id="regional" title="Courts shown with regional figures">
          <p className="max-w-3xl text-ink-2">
            We can’t match these courts to one family court area with confidence, so their pages show the figures for
            the wider region. London’s family work is split between Central, East and West London in ways that don’t
            follow borough boundaries.
          </p>
          <ul className="mt-4 space-y-2">
            {Object.entries(regional).map(([region, slugs]) => (
              <li key={region}>
                <span className="font-medium">{region}:</span> <CourtLinks slugs={slugs} />
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}
