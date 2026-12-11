import type { Metadata, Viewport } from "next";
import { Newsreader, Public_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { SiteFooter } from "@/components/footer";
import { Logo } from "@/components/logo";
import { Links, NavLinks, type NavItem } from "@/components/nav";
import { SITE } from "@/lib/format";
import "./globals.css";

const serif = Newsreader({
  subsets: ["latin"],
  axes: ["opsz"],
  style: ["normal", "italic"],
  variable: "--font-newsreader",
  display: "swap",
});
const sans = Public_Sans({ subsets: ["latin"], variable: "--font-public-sans", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}: how busy is your court?`, template: `%s | ${SITE.name}` },
  description: SITE.tagline,
  openGraph: { siteName: SITE.name, locale: "en_GB", type: "website" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1c1d22" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f12" },
  ],
};

const NAV: NavItem[] = [
  { href: "/crown-courts", label: "Crown Courts", short: "Crown", match: ["/crown-courts", "/courts"] },
  { href: "/magistrates-courts", label: "Magistrates", match: ["/magistrates-courts", "/courts/*-magistrates-court"] },
  {
    href: "/county-courts",
    label: "County courts",
    short: "County",
    match: ["/county-courts", "/family-courts", "/courts/*-county-court", "/courts/mayors-and-city-of-london-court"],
  },
  { href: "/sentencing", label: "Sentencing", match: ["/sentencing", "/sentencing-guidelines"] },
  { href: "/about-the-data", label: "About the data", match: ["/about-the-data"], wideOnly: true },
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`h-full antialiased ${serif.variable} ${sans.variable}`}>
      <body className="flex min-h-full flex-col font-sans">
        <a
          href="#main"
          className="sr-only z-50 rounded-sm bg-ribbon px-4 py-2 font-medium text-white focus:not-sr-only focus:absolute focus:left-4 focus:top-3"
        >
          Skip to content
        </a>
        <header className="bg-masthead text-masthead-ink">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3.5">
            <Link href="/" aria-label={`${SITE.name} home`} className="rounded-sm">
              <Logo />
            </Link>
            <nav aria-label="Main" className="-mb-1 flex max-w-full gap-3.5 overflow-x-auto pb-1 text-sm sm:gap-5">
              <Suspense fallback={<Links items={NAV} />}>
                <NavLinks items={NAV} />
              </Suspense>
            </nav>
          </div>
          <div aria-hidden className="h-[3px] bg-ribbon" />
        </header>

        <main id="main" className="flex-1">
          {children}
        </main>

        <SiteFooter />
      </body>
    </html>
  );
}
