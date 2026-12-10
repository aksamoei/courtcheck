import type { Metadata } from "next";
import Link from "next/link";
import { dataset, getCourts, national } from "@/lib/courts";
import { fmtInt, fmtPct, quarterEnd } from "@/lib/format";

export const metadata: Metadata = {
  title: "Crown Court backlogs and trial delays, court by court",
  description:
    "Every Crown Court in England and Wales compared: cases waiting, months of backlog and the share of trials that didn't go ahead.",
  alternates: { canonical: "/crown-courts" },
};

export default function CrownCourts() {
  const courts = [...getCourts()].sort(
    (a, b) => (b.caseload.backlogMonths ?? -1) - (a.caseload.backlogMonths ?? -1),
  );
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="font-serif text-4xl font-semibold tracking-tight">Crown Courts compared</h1>
      <p className="mt-3 max-w-3xl text-ink-2">
        All {courts.length} Crown Courts in England and Wales, sorted by how many months of cases are waiting.
        Caseload at the {quarterEnd(national.asOf)}; trials {national.trials.period}. Source:{" "}
        <a className="link" href={dataset.source.url}>
          Ministry of Justice
        </a>
        .
      </p>
      <div className="mt-6 overflow-x-auto rounded-lg border border-rule bg-surface">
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
    </div>
  );
}
