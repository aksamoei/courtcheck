import { getCourt, getCourts } from "@/lib/courts";
import { fmtInt, fmtPct } from "@/lib/format";
import { OG_SIZE, shareCard } from "@/lib/og";

export const alt = "Crown Court waiting times and trial delays";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return getCourts().map((c) => ({ slug: c.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCourt(slug);
  if (!c) return shareCard({ eyebrow: "Crown Court", title: "Court Check" });
  if (c.closed) return shareCard({ eyebrow: `Crown Court · ${c.region}`, title: c.name, italic: "This court is closed." });
  return shareCard({
    eyebrow: `Crown Court · ${c.region}`,
    title: c.name,
    stats: [
      { label: "Open cases", value: fmtInt(c.caseload.open) },
      { label: "Months of cases waiting", value: c.caseload.backlogMonths?.toFixed(1) ?? "–" },
      ...(c.trials.listed >= 100
        ? [{ label: "Trials that didn’t go ahead", value: fmtPct(c.trials.ineffectiveRate) }]
        : []),
    ],
  });
}
