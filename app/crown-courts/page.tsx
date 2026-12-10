import type { Metadata } from "next";
import Link from "next/link";
import { dataset, getCourts, getOpenCourts, national, shortName } from "@/lib/courts";
import { fmtInt, fmtPct, quarterEnd } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta({
  title: "Crown Court backlogs and trial delays, court by court",
  description:
    "Every Crown Court in England and Wales compared: cases waiting, months of backlog and the share of trials that didn’t go ahead.",
  path: "/crown-courts",
});

export default function CrownCourts() {
  const courts = [...getOpenCourts()].sort(
    (a, b) => (b.caseload.backlogMonths ?? -1) - (a.caseload.backlogMonths ?? -1),
  );
  const closed = getCourts().filter((c) => c.closed);
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
        Crown Courts compared
      </h1>
      <p className="mt-3 max-w-3xl text-ink-2">
        All {courts.length} Crown Courts in England and Wales, sorted by how many months of cases are waiting. Caseload
        at the {quarterEnd(national.asOf)}; trials {national.trials.period}. Source:{" "}
        <a className="link" href={dataset.source.url}>
          Ministry of Justice
        </a>
        .
      </p>
      <p className="mt-6 flex items-baseline justify-between gap-4 bg-accent-soft px-3 py-2.5 font-semibold sm:hidden">
        <span>England and Wales</span>
        <span className="tabular">{national.backlogMonths.toFixed(1)} months</span>
      </p>
      <ol className="divide-y divide-rule border-b border-rule sm:hidden">
        {courts.map((c) => (
          <li key={c.slug}>
            <Link href={`/courts/${c.slug}`} className="flex items-baseline justify-between gap-4 py-3">
              <span>
                <span className="font-medium underline decoration-ribbon decoration-[1.5px] underline-offset-[3px]">
                  {shortName(c.name)}
                </span>
                <span className="mt-0.5 block text-sm text-ink-2 tabular">
                  {fmtInt(c.caseload.open)} open
                  {c.trials.listed >= 100 && ` · ${fmtPct(c.trials.ineffectiveRate)} trials not going ahead`}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="font-serif text-xl font-semibold tabular">
                  {c.caseload.backlogMonths?.toFixed(1) ?? "–"}
                </span>
                <span className="block text-xs text-ink-3">months</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <div className="mt-6 hidden overflow-x-auto rounded-lg border border-rule bg-surface sm:block">
        <table className="w-full border-collapse text-sm tabular">
          <thead>
            <tr className="text-left text-ink-2">
              <th className="border-b border-rule px-3 py-2 font-medium">Court</th>
              <th className="border-b border-rule px-3 py-2 font-medium">Region</th>
              <th className="border-b border-rule px-3 py-2 text-right font-medium">Open cases</th>
              <th className="border-b border-rule px-3 py-2 text-right font-medium">Months waiting</th>
              <th className="border-b border-rule px-3 py-2 text-right font-medium">Trials not going ahead</th>
            </tr>
          </thead>
          <tbody>
            <tr className="bg-accent-soft font-semibold">
              <td className="border-b border-rule px-3 py-2">England and Wales</td>
              <td className="border-b border-rule px-3 py-2" />
              <td className="border-b border-rule px-3 py-2 text-right">{fmtInt(national.open)}</td>
              <td className="border-b border-rule px-3 py-2 text-right">{national.backlogMonths.toFixed(1)}</td>
              <td className="border-b border-rule px-3 py-2 text-right">{fmtPct(national.trials.ineffectiveRate)}</td>
            </tr>
            {courts.map((c) => (
              <tr key={c.slug}>
                <td className="border-b border-rule px-3 py-2">
                  <Link href={`/courts/${c.slug}`} className="link">
                    {c.name}
                  </Link>
                </td>
                <td className="border-b border-rule px-3 py-2 text-ink-2">{c.region}</td>
                <td className="border-b border-rule px-3 py-2 text-right">{fmtInt(c.caseload.open)}</td>
                <td className="border-b border-rule px-3 py-2 text-right">
                  {c.caseload.backlogMonths?.toFixed(1) ?? "–"}
                </td>
                <td className="border-b border-rule px-3 py-2 text-right">
                  {c.trials.listed >= 100 ? fmtPct(c.trials.ineffectiveRate) : "–"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-ink-3">
        &ldquo;–&rdquo; for trials means fewer than 100 trials were listed in the period, too few for a reliable rate.
      </p>
      {closed.length > 0 && (
        <p className="mt-2 text-sm text-ink-3">
          Closed, so not compared:{" "}
          {closed.map((c, i) => (
            <span key={c.slug}>
              {i > 0 && ", "}
              <Link href={`/courts/${c.slug}`} className="link">
                {c.name}
              </Link>
            </span>
          ))}
          .
        </p>
      )}
    </div>
  );
}
