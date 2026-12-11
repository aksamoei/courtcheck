import { getCourt, getCourts } from "@/lib/courts";
import { areaOf, getAllMagsCourts, getMagsCourt } from "@/lib/magistrates";
import { fmtInt, fmtPct } from "@/lib/format";
import { OG_SIZE, shareCard } from "@/lib/og";

export const alt = "Court waiting times and trial delays";
export const size = OG_SIZE;
export const contentType = "image/png";

export function generateStaticParams() {
  return [...getCourts(), ...getAllMagsCourts()].map((c) => ({ slug: c.slug }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const c = getCourt(slug);
  if (!c) {
    const m = getMagsCourt(slug);
    if (!m) return shareCard({ eyebrow: "Court", title: "Court Check" });
    if (m.closed)
      return shareCard({
        eyebrow: "Magistrates’ court",
        title: m.name,
        italic: "This court is closed.",
      });
    const a = areaOf(m);
    return shareCard({
      eyebrow: `Magistrates’ court · ${a.name} area`,
      title: m.name,
      stats: [
        { label: "Cases waiting in the area", value: fmtInt(a.caseload.open) },
        {
          label: "Months of cases waiting",
          value: a.caseload.backlogMonths?.toFixed(1) ?? "–",
        },
        ...(a.trials.listed >= 100
          ? [
              {
                label: "Trials that didn’t go ahead",
                value: fmtPct(a.trials.ineffectiveRate),
              },
            ]
          : []),
      ],
    });
  }
  if (c.closed)
    return shareCard({
      eyebrow: `Crown Court · ${c.region}`,
      title: c.name,
      italic: "This court is closed.",
    });
  return shareCard({
    eyebrow: `Crown Court · ${c.region}`,
    title: c.name,
    stats: [
      { label: "Open cases", value: fmtInt(c.caseload.open) },
      {
        label: "Months of cases waiting",
        value: c.caseload.backlogMonths?.toFixed(1) ?? "–",
      },
      ...(c.trials.listed >= 100
        ? [
            {
              label: "Trials that didn’t go ahead",
              value: fmtPct(c.trials.ineffectiveRate),
            },
          ]
        : []),
    ],
  });
}
