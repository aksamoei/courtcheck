export const SITE = {
  name: "Court Check",
  url: "https://courtcheck.co.uk",
  tagline:
    "Backlogs, trial delays and visitor information for every Crown Court and magistrates’ court in England and Wales, plus sentencing figures by offence.",
};

export const fmtInt = (n: number) => n.toLocaleString("en-GB");

export const fmtPct = (r: number | null | undefined, dp = 0) => (r == null ? "–" : `${(r * 100).toFixed(dp)}%`);

export const fmtMonths = (m: number | null | undefined) => (m == null ? "–" : `${m.toFixed(1)} months`);

export function fmtDays(d: number | null | undefined): string {
  if (d == null) return "–";
  const months = d / 30.44;
  return months >= 2 ? `${Math.round(d)} days (about ${months.toFixed(1)} months)` : `${Math.round(d)} days`;
}

export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

/** "Q2 2026" -> "end of June 2026" */
export function quarterEnd(q: string): string {
  const [year, quarter] = q.split(" ");
  const month = { Q1: "March", Q2: "June", Q3: "September", Q4: "December" }[quarter] ?? quarter;
  return `end of ${month} ${year}`;
}

/** Comparison words for a value against the national figure (higher = worse). */
export function compareWord(
  value: number,
  nationalValue: number,
): "much worse" | "worse" | "about the same" | "better" | "much better" {
  const r = value / nationalValue;
  if (r >= 1.3) return "much worse";
  if (r >= 1.08) return "worse";
  if (r > 0.92) return "about the same";
  if (r > 0.7) return "better";
  return "much better";
}

export function jsonLd(obj: unknown): string {
  return JSON.stringify(obj).replace(/</g, "\\u003c");
}

/** "2026-12-10T12:36:00Z" -> "10 December 2026" */
export function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/London",
  });
}
