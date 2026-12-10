import type { NextRequest } from "next/server";
import courtSlugs from "@/data/court-slugs.json";
import offenceSlugs from "@/data/sentencing-slugs.json";

const known: Record<string, { set: Set<string>; what: string; back: string; backLabel: string }> = {
  courts: { set: new Set<string>(courtSlugs), what: "Court", back: "/crown-courts", backLabel: "See all Crown Courts" },
  sentencing: { set: new Set<string>(offenceSlugs), what: "Offence", back: "/sentencing", backLabel: "See all offences" },
};

// Data pages stream with a 200 before the page can call notFound(), so unknown
// slugs are rejected here to send a real 404 status to crawlers.
export function proxy(request: NextRequest) {
  const [, section, slug = ""] = request.nextUrl.pathname.split("/");
  const k = known[section];
  if (k && !k.set.has(slug)) {
    return new Response(
      `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>${k.what} not found | Court Check</title></head><body style="font-family:system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem"><h1>${k.what} not found</h1><p>We couldn't find that page. <a href="${k.back}">${k.backLabel}</a>.</p></body></html>`,
      { status: 404, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
}

export const config = {
  matcher: ["/courts/:slug", "/sentencing/:slug"],
};
