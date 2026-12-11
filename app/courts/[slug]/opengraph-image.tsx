import { getCourt, getCourts } from "@/lib/courts";
import { getAllCountyCourts, getCountyCourt } from "@/lib/county";
import { areaOf, getAllMagsCourts, getMagsCourt } from "@/lib/magistrates";
import { fmtInt, fmtPct } from "@/lib/format";
import { OG_SIZE, shareCard } from "@/lib/og";

export const alt = "Court waiting times and trial delays";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return [...getCourts(), ...getAllMagsCourts(), ...getAllCountyCourts()].map((c) => ({ slug: c.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = getCourt(slug);
  if (!c) {
    const m = getMagsCourt(slug);
    if (!m) {
      const cc = getCountyCourt(slug);
      if (!cc) return shareCard({ eyebrow: "Court", title: "Court Check" });
      if (cc.closed) return shareCard({ eyebrow: "County court", title: cc.name, italic: "This court is closed." });
      return shareCard({
        eyebrow: "County court · Civil claims",
        title: cc.name,
        stats: [
          ...(cc.smallClaims
            ? [{ label: "Weeks to a small claims hearing", value: cc.smallClaims.weeks.toFixed(0) }]
            : []),
          ...(cc.trials ? [{ label: "Weeks to a trial", value: cc.trials.weeks.toFixed(0) }] : []),
          { label: "Possession claims in a year", value: fmtInt(cc.possession.claimsTotal12m) },
        ],
      });
    }
    if (m.closed) return shareCard({ eyebrow: "Magistrates’ court", title: m.name, italic: "This court is closed." });
    const a = areaOf(m);
    return shareCard({
      eyebrow: `Magistrates’ court · ${a.name} area`,
      title: m.name,
      stats: [
        { label: "Cases waiting in the area", value: fmtInt(a.caseload.open) },
        { label: "Months of cases waiting", value: a.caseload.backlogMonths?.toFixed(1) ?? "–" },
        ...(a.trials.listed >= 100
          ? [{ label: "Trials that didn’t go ahead", value: fmtPct(a.trials.ineffectiveRate) }]
          : []),
      ],
    });
  }
  if (c.closed)
    return shareCard({ eyebrow: `Crown Court · ${c.region}`, title: c.name, italic: "This court is closed." });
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
