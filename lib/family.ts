// Server-side only: this pulls in the full dataset. Don't import from client components.
import raw from "@/data/family-courts.json";

/** Cases closed over 12 months: average weeks and share within 26 weeks; median for the latest quarter. */
export type Durations = {
  weeks: number;
  within26: number;
  cases12m: number;
  medianLatest: number | null;
  rank?: number;
  series: { q: string; weeks: number; cases: number }[];
};

export type OpenCases = { asOf: string; open: number; overYear: number; overYearShare: number };

export type FamilyFigures = {
  /** Private law: usually separated parents disagreeing about who a child lives with or sees. Null if too few. */
  childArrangements: Durations | null;
  /** Public law care and supervision cases brought by councils. Null if too few. */
  care: Durations | null;
  openChildArrangements: OpenCases | null;
};

export type FamilyArea = FamilyFigures & { region: string };

type FamilyDataset = {
  generated: string;
  source: { release: string; url: string; publisher: string; licence: string };
  asOf: string;
  period: string;
  minimums: { childArrangements: number; care: number };
  ranked: { childArrangements: number; care: number };
  national: FamilyFigures;
  regions: Record<string, FamilyFigures>;
  areas: Record<string, FamilyArea>;
  /** County court slug -> the area (or, where the area isn't clear, the region) whose figures it shows. */
  courts: Record<string, { kind: "area" | "region"; name: string }>;
};

const data = raw as unknown as FamilyDataset;

export const family = data;

/** Display name for a statistics area: MoJ's name with abbreviations spelled out. */
export function areaLabel(name: string): string {
  const special: Record<string, string> = {
    "Bristol (A, NS and G)": "Bristol (Avon, North Somerset and Gloucestershire)",
    "Portsmouth (Hampshire and IOW)": "Portsmouth (Hampshire and the Isle of Wight)",
    "Blackburn/Lancaster": "Blackburn and Lancaster",
    "Stoke on Trent": "Stoke-on-Trent",
  };
  return special[name] ?? name;
}

/** The family figures a county court page shows, or null if the court doesn't hear children cases. */
export function familyFor(slug: string): { kind: "area" | "region"; name: string; figures: FamilyFigures } | null {
  const m = data.courts[slug];
  if (!m) return null;
  const figures = m.kind === "area" ? data.areas[m.name] : data.regions[m.name];
  return figures ? { ...m, figures } : null;
}

/** County courts (slugs) in each statistics area. */
export function courtsByArea(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [slug, m] of Object.entries(data.courts)) if (m.kind === "area") (out[m.name] ??= []).push(slug);
  return out;
}
