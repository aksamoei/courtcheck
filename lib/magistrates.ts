// Server-side only: this pulls in the full dataset. Don't import from client components.
import raw from "@/data/magistrates-courts.json";
import type { QuarterPoint, TrialSummary } from "@/lib/courts";

export type MagsCaseload = {
  asOf: string;
  /** Open cases that need a hearing (Single Justice Procedure cases excluded). */
  open: number;
  openYearAgo: number | null;
  /** Open Single Justice Procedure cases: decided on paper, no hearing. */
  sjpOpen: number;
  receipts12m: number;
  disposals12m: number;
  backlogMonths: number | null;
  backlogRank?: number | null;
  series: QuarterPoint[];
  openByType: { type: string; open: number }[];
};

export type MagsTrials = TrialSummary & {
  topIneffectiveReasons: { reason: string; count: number }[];
  ineffectiveRank?: number | null;
};

/** Median days, for cases completed in one quarter. Null when too few cases to quote. */
export type Timeliness = {
  asOf?: string;
  all?: {
    cases: number;
    chargeToCompletion: number;
    offenceToCompletion: number;
    chargeToFirstListing: number;
  } | null;
  notGuilty?: {
    cases: number;
    chargeToCompletion: number;
    offenceToCompletion: number;
    chargeToFirstListing: number;
  } | null;
};

/** A local justice area: magistrates' statistics are published at this level. */
export type MagsArea = {
  name: string;
  region: string;
  lcjb: string;
  caseload: MagsCaseload;
  trials: MagsTrials;
};

export type MagsCourt = {
  slug: string;
  name: string;
  place: string;
  govukName: string | null;
  govukSlug: string;
  lja: string;
  closed: boolean;
  /** Other jurisdictions GOV.UK lists for the building, e.g. "Crown Court", "Family Court". */
  otherTypes: string[];
  address: { lines: string[]; town: string | null; postcode: string | null };
  lat: number | null;
  lon: number | null;
  phones: { label: string; number: string }[];
  emails: { label: string; address: string }[];
  openingTimes: { label: string; hours: string }[];
  facilities: { name: string; detail: string }[];
};

type MagsDataset = {
  generated: string;
  source: { release: string; url: string; publisher: string; licence: string };
  rankedAreas: { backlog: number; trials: number };
  national: {
    caseload: MagsCaseload;
    trials: MagsTrials;
    timeliness: Timeliness;
  };
  areas: Record<string, MagsArea>;
  timeliness: Record<string, Timeliness>;
  courts: MagsCourt[];
};

const data = raw as unknown as MagsDataset;

export const mags = data;
export const magsNational = data.national;

export function getMagsCourts(): MagsCourt[] {
  return data.courts.filter((c) => !c.closed);
}

/** Every court with a page, closed ones included. */
export function getAllMagsCourts(): MagsCourt[] {
  return data.courts;
}

export function getMagsCourt(slug: string): MagsCourt | undefined {
  return data.courts.find((c) => c.slug === slug);
}

export function areaOf(c: MagsCourt): MagsArea {
  return data.areas[c.lja];
}

export function getAreas(): [string, MagsArea][] {
  return Object.entries(data.areas);
}

/** Courts sharing a local justice area (and so sharing its figures). */
export function courtsInArea(lja: string): MagsCourt[] {
  return getMagsCourts().filter((c) => c.lja === lja);
}

export function timelinessFor(lcjb: string): Timeliness | undefined {
  return data.timeliness[lcjb];
}

type Located = { lat: number | null; lon: number | null };

/** Great-circle distance in km. */
export function distanceKm(a: Located, b: Located): number {
  if (a.lat == null || a.lon == null || b.lat == null || b.lon == null)
    return Infinity;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function nearest<T extends Located & { slug: string }>(
  from: Located & { slug: string },
  pool: T[],
  n = 4,
): { court: T; km: number }[] {
  return pool
    .filter((c) => c.slug !== from.slug)
    .map((c) => ({ court: c, km: distanceKm(from, c) }))
    .filter((x) => Number.isFinite(x.km))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

/** "Westminster Magistrates’ Court" -> "Westminster". */
export function magsShortName(c: MagsCourt): string {
  return c.place;
}
