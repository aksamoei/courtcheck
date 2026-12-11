import Link from "next/link";
import { LineChart } from "@/components/charts";
import { DataTable, Figure, Section, StatTile } from "@/components/ui";
import { type FamilyFigures, areaLabel, family } from "@/lib/family";
import { compareWord, fmtInt, fmtPct, ordinal } from "@/lib/format";

const nat = family.national;
const weeks = (n: number) => `${Math.round(n)} weeks`;
type Tone = "good" | "warning" | "critical";
const toneFor = (w: ReturnType<typeof compareWord>): Tone =>
  w === "much worse" ? "critical" : w === "worse" ? "warning" : "good";
const vsNational = (w: ReturnType<typeof compareWord>) =>
  w === "about the same"
    ? "About the national average"
    : `${w[0].toUpperCase()}${w.slice(1)} than the national average`;

/** Family figures for the area (or region) a county court is in: child arrangements and care cases. */
export function FamilySection({
  courtName,
  kind,
  name,
  f,
}: {
  courtName: string;
  kind: "area" | "region";
  name: string;
  f: FamilyFigures;
}) {
  const ca = f.childArrangements;
  const care = f.care;
  const open = f.openChildArrangements;
  const where = kind === "area" ? `the ${areaLabel(name)} family court area` : name === "Wales" ? "Wales" : name;
  const caWord = ca && nat.childArrangements ? compareWord(ca.weeks, nat.childArrangements.weeks) : null;
  const careWord = care && nat.care ? compareWord(care.weeks, nat.care.weeks) : null;
  return (
    <Section id="family" title="Family cases about children">
      <p className="max-w-3xl text-ink-2">
        {courtName} also hears family cases. The Ministry of Justice publishes family court figures for areas, not
        single courts, so these cover {where}
        {kind === "region" &&
          " as a whole: we can’t match this court to one of the smaller areas with confidence, so we show the wider figures"}
        . They are for cases that finished from {family.period}.
      </p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile
          label="Child arrangements cases: average length"
          value={ca ? weeks(ca.weeks) : "–"}
          status={caWord ? { tone: toneFor(caWord), text: vsNational(caWord) } : undefined}
          note={
            ca?.rank
              ? `${ordinal(ca.rank)} longest of ${family.ranked.childArrangements} areas · national ${weeks(nat.childArrangements!.weeks)}`
              : nat.childArrangements
                ? `National ${weeks(nat.childArrangements.weeks)}`
                : undefined
          }
        />
        <StatTile
          label="Finished within 26 weeks"
          value={ca ? fmtPct(ca.within26) : "–"}
          note={nat.childArrangements ? `National ${fmtPct(nat.childArrangements.within26)}` : undefined}
        />
        <StatTile
          label="Care cases: average length"
          value={care ? weeks(care.weeks) : "–"}
          status={careWord ? { tone: toneFor(careWord), text: vsNational(careWord) } : undefined}
          note={nat.care ? `National ${weeks(nat.care.weeks)}` : undefined}
        />
        <StatTile
          label="Open child arrangements cases over a year old"
          value={open ? fmtPct(open.overYearShare) : "–"}
          note={
            open
              ? `${fmtInt(open.overYear)} of ${fmtInt(open.open)} open cases${nat.openChildArrangements ? ` · national ${fmtPct(nat.openChildArrangements.overYearShare)}` : ""}`
              : undefined
          }
        />
      </div>
      {ca && ca.series.length > 1 && (
        <div className="mt-6">
          <Figure
            title="Child arrangements cases: average weeks from application to the end of the case"
            note={`Cases that finished in each quarter, ${where}.`}
            table={
              <DataTable
                caption={`Child arrangements cases, ${where}: cases finished and average weeks by quarter`}
                head={["Quarter", "Cases finished", "Average weeks"]}
                rows={ca.series.map((p) => [p.q, p.cases, p.weeks.toFixed(1)])}
              />
            }
          >
            <LineChart
              title={`Average weeks for child arrangements cases, ${where}, by quarter`}
              format="weeks"
              points={ca.series.map((p) => ({ label: p.q, value: p.weeks }))}
            />
          </Figure>
        </div>
      )}
      <p className="mt-4 max-w-3xl text-sm text-ink-2">
        Child arrangements cases are usually between separated parents who can’t agree who a child lives with or spends
        time with. Care cases are brought by councils to protect a child.{" "}
        <Link href="/family-courts" className="link">
          Compare every family court area
        </Link>
        .
      </p>
    </Section>
  );
}
