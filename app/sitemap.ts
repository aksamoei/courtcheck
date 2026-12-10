import type { MetadataRoute } from "next";
import { dataset, getCourts } from "@/lib/courts";
import { SITE } from "@/lib/format";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(dataset.generated);
  return [
    { url: SITE.url, lastModified, priority: 1 },
    { url: `${SITE.url}/crown-courts`, lastModified, priority: 0.9 },
    { url: `${SITE.url}/about-the-data`, lastModified, priority: 0.3 },
    ...getCourts().map((c) => ({ url: `${SITE.url}/courts/${c.slug}`, lastModified, priority: 0.8 })),
  ];
}
