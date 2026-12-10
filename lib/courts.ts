// Server-side only: this pulls in the full dataset. Don't import from client components.
import raw from "@/data/crown-courts.json";

export type QuarterPoint = { q: string; receipts: number; disposals: number; open: number };

export type TrialSummary = {
  period: string;
  listed: number;
  effective: number;
  cracked: number;
  ineffective: number;
  vacated: number;
  effectiveRate: number | null;
  ineffectiveRate: number | null;
};

export type Court = {
  slug: string;
  /** GOV.UK lists the court as closed; its page explains and points to nearby courts. */
  closed: boolean;
  /** Last quarter with any receipts, disposals or open cases, e.g. "2024 Q3". */
  lastActive: string | null;
  name: string;
  mojName: string;
  region: string;
  lcjb: string;
  govukSlug: string | null;
  address: { lines: string[]; town: string | null; postcode: string | null };
  lat: number | null;
  lon: number | null;
  phones: { label: string; number: string }[];
  emails: { label: string; address: string }[];
  openingTimes: { label: string; hours: string }[];
  facilities: { name: string; detail: string }[];
  caseload: {
    asOf: string;
    open: number;
    openYearAgo: number | null;
    receipts12m: number;
    disposals12m: number;
    backlogMonths: number | null;
    backlogRank?: number;
    series: QuarterPoint[];
    openByOffence: { group: string; open: number }[];
  };
  trials: TrialSummary & {
    topIneffectiveReasons: { reason: string; count: number }[];
    yearly: { year: number; ineffectiveRate: number | null; listed: number }[];
    ineffectiveRank: number | null;
  };
  areaOpenAge: { area: string; medianDays: number | null; meanDays: number | null; asOf: string | null };
};

export type Dataset = {
  generated: string;
  source: { release: string; url: string; publisher: string; licence: string };
  rankedCourts: { backlog: number; trials: number };
  national: {
    asOf: string;
    open: number;
    receipts12m: number;
    backlogMonths: number;
    trials: TrialSummary;
    topIneffectiveReasons: { reason: string; count: number }[];
    openMedianDays: number | null;
  };
  courts: Court[];
};

const data = raw as unknown as Dataset;

export const dataset = data;
export const national = data.national;

/** Courts that still sit. Use for rankings, lists of places to go and comparisons. */
export function getOpenCourts(): Court[] {
  return data.courts.filter((c) => !c.closed);
}

export function getCourts(): Court[] {
  return data.courts;
}

export function getCourt(slug: string): Court | undefined {
  return data.courts.find((c) => c.slug === slug);
}

/** Great-circle distance in km. */
function distanceKm(a: Court, b: Court): number {
  if (a.lat == null || a.lon == null || b.lat == null || b.lon == null) return Infinity;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function nearbyCourts(court: Court, n = 4): { court: Court; km: number }[] {
  return data.courts
    .filter((c) => c.slug !== court.slug && !c.closed)
    .map((c) => ({ court: c, km: distanceKm(court, c) }))
    .filter((x) => Number.isFinite(x.km))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

export const REGIONS = ["London", "South East", "South West", "Midlands", "North West", "North East", "Wales"];

/** "Leeds Crown Court" -> "Leeds"; "Manchester Crown Court (Crown Square)" -> "Manchester (Crown Square)". */
export function shortName(name: string): string {
  return name.replace(/ Crown Court(?= \(|$)/, "");
}
