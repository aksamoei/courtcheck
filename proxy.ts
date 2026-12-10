import type { NextRequest } from "next/server";
import slugs from "@/data/court-slugs.json";

const known = new Set<string>(slugs);

// Court pages stream with a 200 before the page can call notFound(), so unknown
// slugs are rejected here to send a real 404 status to crawlers.
export function proxy(request: NextRequest) {
  const slug = request.nextUrl.pathname.split("/")[2] ?? "";
  if (!known.has(slug)) {
    return new Response(
      `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Court not found | Court Check</title></head><body style="font-family:system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem"><h1>Court not found</h1><p>We couldn't find that court. <a href="/crown-courts">See all Crown Courts</a>.</p></body></html>`,
      { status: 404, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
}

export const config = {
  matcher: "/courts/:slug",
};
