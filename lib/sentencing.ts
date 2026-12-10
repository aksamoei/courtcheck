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
  const one = (n: number) => n.toFixed(1).replace(/\.0$/, "");
  return months >= 24 ? `${one(months / 12)} years` : `${one(months)} months`;
}

export const fmtGbp = (n: number | null | undefined) => (n == null ? "–" : `£${Math.round(n).toLocaleString("en-GB")}`);

/** Police force area (as named in the sentencing data) for a Crown Court's local criminal justice board area. */
export function pfaForLcjb(lcjb: string): string | null {
  const name = lcjb.replace(/ LCJB$/, "");
  if (/London$/.test(name)) return "Metropolitan";
  if (name === "Hampshire and Isle of Wight") return "Hampshire";
  return data.offences[0]?.areas.some((a) => a.name === name) ? name : null;
}

/** Friendly label for a police force area. */
export function pfaLabel(pfa: string): string {
  return pfa === "Metropolitan" ? "London (Metropolitan Police area)" : `the ${pfa} police force area`;
}

/** Common offences dealt with by magistrates, shown on magistrates' court pages. */
export const MAGISTRATES_OFFENCES = [
  "speeding",
  "drink-driving",
  "driving-without-insurance",
  "using-a-mobile-phone-while-driving",
  "driving-while-disqualified",
  "common-assault",
  "assault-on-an-emergency-worker",
  "shoplifting",
  "criminal-damage",
  "possession-of-cannabis",
];

/** Offences most often dealt with at the Crown Court, shown on court pages. */
export const CROWN_COURT_OFFENCES = [
  "actual-bodily-harm",
  "gbh-without-intent",
  "gbh-with-intent",
  "burglary-of-a-home",
  "robbery",
  "supplying-class-a-drugs",
  "possession-of-a-knife",
  "coercive-control",
  "dangerous-driving",
  "fraud-by-false-representation",
];
