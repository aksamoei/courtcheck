import type { ReactNode } from "react";
import { explainMaximum, type GridTable, type Guideline, type PlainTable } from "@/lib/guidelines";

const th = "border-b border-rule px-3 py-2 text-left align-bottom font-medium text-ink-2";
const td = "border-b border-rule px-3 py-2 align-top";

function Grid({ t, caption }: { t: GridTable; caption: string }) {
  return (
    <table className="w-full min-w-[36rem] border-collapse text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        {t.group && t.group !== "Culpability" && (
          <tr>
            <th className="border-b border-rule px-3 py-2" />
            <th colSpan={t.cols.length} scope="colgroup" className={`${th} text-center`}>
              {t.group}
            </th>
          </tr>
        )}
        <tr>
          <th scope="col" className={th}>
            {t.corner}
          </th>
          {t.cols.map((c) => (
            <th key={c} scope="col" className={th}>
              {t.group === "Culpability" ? `Culpability ${c}` : c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {t.rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) =>
              "label" in c ? (
                <th key={j} scope="row" className={`${td} w-32 text-left font-semibold`}>
                  {c.label}
                  {c.detail && <div className="mt-0.5 text-xs font-normal text-ink-3">{c.detail}</div>}
                </th>
              ) : (
                <td key={j} className={td}>
                  <div className="font-semibold">{c.sp}</div>
                  {c.range && <div className="mt-0.5 text-xs text-ink-2">Range: {c.range}</div>}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

// Phones: one card per category instead of a wide grid (only one of the two is displayed).
function GridCards({ t }: { t: GridTable }) {
  const colName = (c: string) => (t.group === "Culpability" ? `Culpability ${c}` : c);
  return (
    <ul className="mt-3 space-y-3 sm:hidden">
      {t.rows.map((r, i) => {
        const head = r[0];
        return (
          <li key={i} className="rounded-lg border border-rule bg-surface p-3 text-sm">
            {"label" in head && (
              <div className="font-semibold">
                {head.label}
                {head.detail && <div className="mt-0.5 text-xs font-normal text-ink-3">{head.detail}</div>}
              </div>
            )}
            <dl className="mt-2 divide-y divide-rule">
              {r.slice(1).map((c, j) =>
                "sp" in c ? (
                  <div key={j} className="py-2">
                    <dt className="text-xs text-ink-3">{colName(t.cols[j])}</dt>
                    <dd className="font-semibold">{c.sp}</dd>
                    {c.range && <dd className="text-xs text-ink-2">Range: {c.range}</dd>}
                  </div>
                ) : null,
              )}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function Plain({ t, caption }: { t: PlainTable; caption: string }) {
  return (
    <table className="w-full min-w-[32rem] border-collapse sm:table-fixed text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        {t.head.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <th key={j} colSpan={c.colspan} scope={c.colspan ? "colgroup" : "col"} className={th}>
                {c.text}
              </th>
            ))}
          </tr>
        ))}
      </thead>
      <tbody>
        {t.rows.map((r, i) => (
          <tr key={i} className={r.every((c) => c.th) ? "bg-paper-2" : undefined}>
            {r.map((c, j) =>
              c.th ? (
                <th
                  key={j}
                  colSpan={c.colspan}
                  scope={j === 0 ? "row" : "col"}
                  className={`${td} text-left font-semibold`}
                >
                  {c.text}
                </th>
              ) : (
                <td key={j} colSpan={c.colspan} className={td}>
                  {c.text}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-rule bg-surface p-4 shadow-soft">
      <dt className="text-sm text-ink-2">{label}</dt>
      <dd className="mt-1 font-serif text-xl font-semibold leading-snug">{value}</dd>
    </div>
  );
}

export function GuidelineSection({ g, name, inPractice }: { g: Guideline; name: string; inPractice?: ReactNode }) {
  const caption = `Sentencing Council guideline for ${name}: starting points and ranges`;
  const council = g.source === "Sentencing Council";
  return (
    <>
      {!council ? (
        <p className="mb-4 max-w-3xl text-ink-2">
          There is no Sentencing Council guideline for {name}: the sentence is set by law, in{" "}
          <a className="link" href={g.url}>
            {g.source}
          </a>
          .
        </p>
      ) : (
        <p className="mb-4 max-w-3xl text-ink-2">
          Courts in England and Wales must follow the{" "}
          <a className="link" href={g.url}>
            Sentencing Council’s guideline
          </a>{" "}
          unless that would be contrary to the interests of justice. It sets the range a court works within for a single
          offence, before any reduction for a guilty plea.
        </p>
      )}
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label="Maximum sentence (set by law)" value={explainMaximum(g.maximum)} />
        <Fact label={council ? "Guideline range" : "Sentence"} value={g.offenceRange} />
        {g.startingPoint && <Fact label="Usual starting point" value={g.startingPoint} />}
      </dl>

      {g.table && (
        <div className="mt-6">
          <h3 className="font-semibold">
            {g.table.grid ? "Starting points and ranges by category" : "How the guideline sets the sentence"}
          </h3>
          {g.table.grid && (
            <p className="mt-1 max-w-3xl text-sm text-ink-2">
              The court first decides how much harm was caused and how{" "}
              {g.table.group === "Role" ? "big a role the offender played" : "blameworthy the offender was"}, which
              gives a starting point. It then moves up or down within the range for aggravating and mitigating factors,
              such as previous convictions or genuine remorse.
            </p>
          )}
          {g.table.grid && <GridCards t={g.table} />}
          <div
            className={`mt-3 overflow-x-auto rounded-lg border border-rule bg-surface ${g.table.grid ? "hidden sm:block" : ""}`}
          >
            {g.table.grid ? <Grid t={g.table} caption={caption} /> : <Plain t={g.table} caption={caption} />}
          </div>
        </div>
      )}

      {g.note && <p className="mt-4 max-w-3xl text-sm text-ink-2">{g.note}</p>}
      {inPractice && <p className="mt-4 max-w-3xl border-l-[3px] border-ribbon pl-4 text-ink">{inPractice}</p>}
      {council && (
        <p className="mt-4 max-w-3xl text-sm text-ink-3">
          A guilty plea at the first opportunity cuts the sentence by up to a third.{" "}
          {g.effective ? `Guideline in force from ${g.effective}. ` : ""}Summary of{" "}
          <a className="link" href={g.url}>
            {g.title}
          </a>
          , {g.source}, reproduced under the Open Government Licence v3.0. Read the full guideline for the factors the
          court considers.
        </p>
      )}
    </>
  );
}
