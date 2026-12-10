import { fmtInt, fmtPct } from "@/lib/format";
import { OG_SIZE, shareCard } from "@/lib/og";
import { fmtGbp, fmtTerm, getOffence, getOffences } from "@/lib/sentencing";

export const alt = "Sentencing statistics for this offence in England and Wales";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return getOffences().map((o) => ({ offence: o.slug }));
}

export default async function Image({ params }: { params: Promise<{ offence: string }> }) {
  const { offence } = await params;
  const o = getOffence(offence);
  if (!o) return shareCard({ eyebrow: "Sentencing", title: "Court Check" });
  const l = o.latest;
  const custody = l.outcomes.find((x) => x.key === "custody")?.count ?? 0;
  const fines = l.outcomes.find((x) => x.key === "fine")?.count ?? 0;
  const r = l.custodyRate ?? 0;
  const stats = [
    { label: "People sentenced", value: fmtInt(l.sentenced) },
    { label: "Sent straight to prison", value: fmtPct(r, r > 0 && r < 0.01 ? 1 : 0) },
  ];
  if (custody >= 20)
    stats.push({
      label: "Average prison sentence",
      value: l.avgCustodyMonths != null ? fmtTerm(l.avgCustodyMonths) : "Life",
    });
  else if (fines >= 20) stats.push({ label: "Average fine", value: fmtGbp(l.avgFine) });
  return shareCard({
    eyebrow: `Sentencing · ${o.group}`,
    title: o.name,
    italic: "What sentences do people get?",
    stats,
  });
}
