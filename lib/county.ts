// Server-side only: this pulls in the full dataset. Don't import from client components.
import raw from "@/data/county-courts.json";

/** Average weeks from claim to hearing: a 12-month figure weighted by hearings, plus the quarterly series. */
export type Waiting = {
  weeks: number;
  hearings12m: number;
  rank?: number;
  series: { q: string; weeks: number }[];
};

export type Possession = {
  claims12m: { mortgage: number; socialLandlord: number; privateLandlord: number; accelerated: number };
  claimsTotal12m: number;
  repossessions12m: {
    mortgage: number;
    socialLandlord: number;
    privateLandlord: number;
    accelerated: number;
    other: number;
  };
  repossessionsTotal12m: number;
  series: { q: string; claims: number; repossessions: number }[];
};

export type CountyCourt = {
  slug: string;
  name: string;
  place: string;
  code: number;
  govukName: string | null;
  govukSlug: string;
  closed: boolean;
  address: { lines: string[]; town: string | null; postcode: string | null };
  lat: number | null;
  lon: number | null;
  phones: { label: string; number: string }[];
  emails: { label: string; address: string }[];
  openingTimes: { label: string; hours: string }[];
  facilities: { name: string; detail: string }[];
  /** Null when the court held too few small claims hearings in the year to quote a figure. */
  smallClaims: Waiting | null;
  /** Fast, multi and intermediate track trials. Null when too few. */
  trials: Waiting | null;
  possession: Possession;
};

type CountyDataset = {
  generated: string;
  source: { release: string; url: string; publisher: string; licence: string };
  asOf: string;
  period: string;
  ranked: { smallClaims: number; trials: number };
  minimums: { smallClaims: number; trials: number };
  national: { smallClaims: Waiting; trials: Waiting; possession: Possession };
  courts: CountyCourt[];
};

const data = raw as unknown as CountyDataset;

export const county = data;
export const countyNational = data.national;

export function getCountyCourts(): CountyCourt[] {
  return data.courts.filter((c) => !c.closed);
}

/** Every court with a page, closed ones included. */
export function getAllCountyCourts(): CountyCourt[] {
  return data.courts;
}

export function getCountyCourt(slug: string): CountyCourt | undefined {
  return data.courts.find((c) => c.slug === slug);
}
