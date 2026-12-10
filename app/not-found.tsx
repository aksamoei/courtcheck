import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "@/components/search";
import { searchItems } from "@/lib/search-items";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:py-24">
      <div className="max-w-2xl">
        <p className="eyebrow">Error 404</p>
        <h1 className="mt-2 font-serif text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
          We couldn’t find that page
        </h1>
        <p className="mt-4 text-lg text-ink-2">
          It may have moved, or the address may be mistyped. Search for a court or an offence instead.
        </p>
        <div className="mt-8">
          <Search items={searchItems()} placeholder="Court, town or offence" />
        </div>
        <p className="mt-6 text-sm text-ink-2">
          Or browse{" "}
          <Link href="/crown-courts" className="link">
            all Crown Courts
          </Link>{" "}
          or{" "}
          <Link href="/sentencing" className="link">
            sentencing by offence
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
