import { NextResponse, type NextRequest } from "next/server";
import countySlugs from "@/data/county-slugs.json";
import courtSlugs from "@/data/court-slugs.json";
import magsSlugs from "@/data/mags-slugs.json";
import offenceSlugs from "@/data/sentencing-slugs.json";

const known: Record<string, Set<string>> = {
  courts: new Set<string>([...courtSlugs, ...magsSlugs, ...countySlugs]),
  sentencing: new Set<string>(offenceSlugs),
};

// Data pages stream with a 200 before the page can call notFound(), so unknown
// slugs are rewritten here to a path no route matches. Next then renders
// app/not-found.tsx with a real 404 status, keeping the address in the browser.
export function proxy(request: NextRequest) {
  const [, section, slug = ""] = request.nextUrl.pathname.split("/");
  const set = known[section];
  if (set && !set.has(slug)) {
    return NextResponse.rewrite(new URL("/__not-found", request.url));
  }
}

export const config = {
  matcher: ["/courts/:slug", "/sentencing/:slug"],
};
