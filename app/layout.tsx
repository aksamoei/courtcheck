import type { Metadata, Viewport } from "next";
import { Newsreader, Public_Sans } from "next/font/google";
import Link from "next/link";
import { Suspense } from "react";
import { Logo, LogoMark } from "@/components/logo";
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
  { href: "/sentencing", label: "Sentencing", match: ["/sentencing", "/sentencing-guidelines"] },
  { href: "/about-the-data", label: "About the data", short: "About", match: ["/about-the-data"] },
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
            <nav aria-label="Main" className="flex gap-5 text-sm">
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

        <footer className="mt-20 border-t border-rule bg-paper-2 text-sm text-ink-2">
          <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 md:grid-cols-[1fr_2fr]">
            <div>
              <div className="flex items-center gap-2.5 text-ink">
                <LogoMark className="h-8 w-8" background />
                <span className="font-serif text-lg font-semibold">{SITE.name}</span>
              </div>
              <p className="mt-3 max-w-xs">Official court statistics for England and Wales, made readable.</p>
              <ul className="mt-4 space-y-1">
                {NAV.map((n) => (
                  <li key={n.href}>
                    <Link href={n.href} className="link">
                      {n.label}
                    </Link>
                  </li>
                ))}
                <li>
                  <Link href="/sentencing-guidelines" className="link">
                    Sentencing guidelines
                  </Link>
                </li>
              </ul>
            </div>
            <div className="space-y-3">
              <p>
                Court statistics: Ministry of Justice, Criminal court statistics quarterly. Sentencing: Ministry of
                Justice, Criminal Justice System statistics. Court details: GOV.UK Find a court or tribunal. Guideline
                ranges: Sentencing Council. All used under the{" "}
                <a className="link" href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">
                  Open Government Licence v3.0
                </a>
                .
              </p>
              <p>
                {SITE.name} is independent. It is not affiliated with HM Courts &amp; Tribunals Service or the Ministry
                of Justice, and nothing here is legal advice. Always follow the instructions in your court letter.
              </p>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
