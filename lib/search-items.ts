import type { SearchItem } from "@/components/search";
import { getCourts } from "@/lib/courts";
import { getCountyCourts } from "@/lib/county";
import { familyFor } from "@/lib/family";
import { getMagsCourts, mags } from "@/lib/magistrates";
import { getOffences } from "@/lib/sentencing";

/** Everything the site search can find: courts (by name, town, postcode, area) and offences. */
export function searchItems(): SearchItem[] {
  return [
    ...getCourts().map((c) => ({
      label: c.name,
      sub: c.closed ? "Closed" : [c.address.town, c.address.postcode?.split(" ")[0]].filter(Boolean).join(" · "),
      href: `/courts/${c.slug}`,
      kind: "Court" as const,
      terms: [c.address.town, c.address.postcode, c.region, c.mojName, c.lcjb.replace(" LCJB", "")]
        .filter(Boolean)
        .join(" "),
    })),
    ...getMagsCourts().map((c) => ({
      label: c.name,
      sub: [c.address.town, c.address.postcode?.split(" ")[0]].filter(Boolean).join(" · "),
      href: `/courts/${c.slug}`,
      kind: "Court" as const,
      terms: [c.address.town, c.address.postcode, c.govukName, mags.areas[c.lja]?.name, "magistrates"]
        .filter(Boolean)
        .join(" "),
    })),
    ...getCountyCourts().map((c) => ({
      label: c.name,
      sub: [c.address.town, c.address.postcode?.split(" ")[0]].filter(Boolean).join(" · "),
      href: `/courts/${c.slug}`,
      kind: "Court" as const,
      terms: [
        c.address.town,
        c.address.postcode,
        c.govukName,
        "county civil small claims possession",
        familyFor(c.slug) && "family court children",
      ]
        .filter(Boolean)
        .join(" "),
    })),
    ...getOffences().map((o) => ({
      label: o.name,
      sub: "Sentences",
      href: `/sentencing/${o.slug}`,
      kind: "Offence" as const,
      terms: `${o.group} ${o.slug.replace(/-/g, " ")} sentence sentencing`,
    })),
  ];
}
