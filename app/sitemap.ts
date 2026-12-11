import type { MetadataRoute } from "next";
import { dataset, getCourts } from "@/lib/courts";
import { SITE } from "@/lib/format";
import { guidelines } from "@/lib/guidelines";
import { county, getAllCountyCourts } from "@/lib/county";
import { family } from "@/lib/family";
import { getAllMagsCourts, mags } from "@/lib/magistrates";
import { getOffences, sentencing } from "@/lib/sentencing";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(dataset.generated);
  const sentencingModified = new Date(sentencing.generated);
  const magsModified = new Date(mags.generated);
  const countyModified = new Date(county.generated);
  return [
    { url: SITE.url, lastModified, priority: 1 },
    { url: `${SITE.url}/crown-courts`, lastModified, priority: 0.9 },
    { url: `${SITE.url}/magistrates-courts`, lastModified: magsModified, priority: 0.9 },
    { url: `${SITE.url}/county-courts`, lastModified: countyModified, priority: 0.9 },
    { url: `${SITE.url}/family-courts`, lastModified: new Date(family.generated), priority: 0.9 },
    { url: `${SITE.url}/sentencing`, lastModified: sentencingModified, priority: 0.9 },
    { url: `${SITE.url}/sentencing-guidelines`, lastModified: new Date(guidelines.generated), priority: 0.8 },
    ...getOffences().map((o) => ({
      url: `${SITE.url}/sentencing/${o.slug}`,
      lastModified: sentencingModified,
      priority: 0.8,
    })),
    { url: `${SITE.url}/about-the-data`, lastModified, priority: 0.3 },
    ...getCourts().map((c) => ({ url: `${SITE.url}/courts/${c.slug}`, lastModified, priority: c.closed ? 0.2 : 0.8 })),
    ...getAllMagsCourts().map((c) => ({
      url: `${SITE.url}/courts/${c.slug}`,
      lastModified: magsModified,
      priority: c.closed ? 0.2 : 0.8,
    })),
    ...getAllCountyCourts().map((c) => ({
      url: `${SITE.url}/courts/${c.slug}`,
      lastModified: countyModified,
      priority: c.closed ? 0.2 : 0.7,
    })),
  ];
}
