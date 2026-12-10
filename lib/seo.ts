import type { Metadata } from "next";
import { SITE } from "@/lib/format";

const SUFFIX = ` | ${SITE.name}`;
const MAX_TITLE = 65; // past this Google usually truncates
const MAX_DESC = 160;

/**
 * Join sentences into a meta description, skipping any that would push it past 160
 * characters, so search results never end mid-sentence. The first sentence always stays.
 */
export function fitDescription(...sentences: (string | false | null | undefined)[]): string {
  const parts = sentences.filter((s): s is string => !!s);
  let out = parts[0] ?? "";
  for (const s of parts.slice(1)) {
    if (out.length + 1 + s.length <= MAX_DESC) out += ` ${s}`;
  }
  return out;
}

/**
 * Full metadata for a page. Page-level `openGraph` replaces the layout's rather than merging,
 * so every field is set here. The " | Court Check" suffix is dropped when it would make the
 * title too long to show in full.
 */
export function pageMeta({
  title,
  description,
  path,
  absolute = false,
  index = true,
  siteImage = true,
}: {
  title: string;
  description: string;
  path: string;
  absolute?: boolean;
  index?: boolean;
  /** Use the site-wide share image. Pass false on routes with their own opengraph-image file:
   *  an explicit image here would override it. */
  siteImage?: boolean;
}): Metadata {
  const withSuffix = !absolute && title.length + SUFFIX.length <= MAX_TITLE;
  return {
    title: withSuffix ? title : { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE.name,
      locale: "en_GB",
      type: "website",
      ...(siteImage ? { images: ["/opengraph-image"] } : {}),
    },
    ...(index ? {} : { robots: { index: false } }),
  };
}
