// Server-side only. Sentencing Council guideline ranges, built by pipeline/build_guidelines.py.
import raw from "@/data/guidelines.json";

export type GridCell = { label: string; detail?: string } | { sp: string; range?: string };
export type GridTable = {
  grid: true;
  corner: string;
  group: string | null;
  cols: string[];
  rows: GridCell[][];
};
export type PlainCell = { text: string; colspan?: number; th?: boolean };
export type PlainTable = { grid: false; head: PlainCell[][]; rows: PlainCell[][] };

export type Guideline = {
  title: string;
  url: string;
  source: string;
  maximum: string;
  offenceRange: string;
  startingPoint: string | null;
  effective: string | null;
  note: string | null;
  table: GridTable | PlainTable | null;
};

type Data = {
  generated: string;
  source: { name: string; url: string; licence: string };
  guidelines: Record<string, Guideline>;
};

export const guidelines = raw as unknown as Data;

export function getGuideline(slug: string): Guideline | undefined {
  return guidelines.guidelines[slug];
}

// Fine levels on the standard scale (Criminal Justice Act 1982 s.37). Level 5 has been unlimited
// for offences committed since 12 March 2015.
export const FINE_LEVELS: [string, string][] = [
  ["Level 1", "£200"],
  ["Level 2", "£500"],
  ["Level 3", "£1,000"],
  ["Level 4", "£2,500"],
  ["Level 5", "Unlimited"],
];

// Fine bands, as a share of the offender's relevant weekly income.
export const FINE_BANDS: { band: string; start: string; range: string }[] = [
  { band: "A", start: "50%", range: "25 – 75%" },
  { band: "B", start: "100%", range: "75 – 125%" },
  { band: "C", start: "150%", range: "125 – 175%" },
  { band: "D", start: "250%", range: "200 – 300%" },
  { band: "E", start: "400%", range: "300 – 500%" },
  { band: "F", start: "600%", range: "500 – 700%" },
];

// "Level 3 fine" -> "Level 3 fine (up to £1,000)", where the amount isn't already given.
export function explainMaximum(max: string): string {
  if (/£/.test(max)) return max;
  return max.replace(/^Level ([1-4]) fine/i, (m, n: string) => `${m} (up to ${FINE_LEVELS[Number(n) - 1][1]})`);
}
