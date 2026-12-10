// Server-side only: this pulls in the full dataset. Don't import from client components.
import raw from "@/data/sentencing.json";

export type Summary = {
  sentenced: number;
  custodyRate: number | null;
  avgCustodyMonths: number | null;
  avgFine: number | null;
};

export type Band = { label: string; count: number };

export type Offence = {
  slug: string;
  name: string;
  group: string;
  about: string;
  mojLabels: string[];
  latest: Summary & {
    outcomes: { key: string; label: string; count: number }[];
    custodyLengths: Band[];
    fineAmounts: Band[];
    pointsOnly?: number;
    disqualified?: number;
    banLengths?: Band[];
  };
  trend: (Summary & { year: number; label: string })[];
  areas: (Summary & { name: string })[];
};

export type SentencingData = {
  generated: string;
  source: { name: string; url: string; publisher: string; licence: string };
  latestYear: number;
  latestLabel: string;
  minArea: number;
  national: (Summary & { year: number; label: string })[];
  offences: Offence[];
};

const data = raw as unknown as SentencingData;

export const sentencing = data;

export const GROUPS = [
  "Motoring",
  "Violence",
  "Sexual offences",
  "Theft and property",
  "Drugs and weapons",
  "Public order and other",
];

export function getOffences(): Offence[] {
  return data.offences;
}

export function getOffence(slug: string): Offence | undefined {
  return data.offences.find((o) => o.slug === slug);
}

/** Average custodial term as words: "8.4 months" or "3.2 years". */
export function fmtTerm(months: number | null | undefined): string {
  if (months == null) return "–";
  return months >= 24 ? `${(months / 12).toFixed(1)} years` : `${months.toFixed(1)} months`;
}

export const fmtGbp = (n: number | null | undefined) => (n == null ? "–" : `£${Math.round(n).toLocaleString("en-GB")}`);
