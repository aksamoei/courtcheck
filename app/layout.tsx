import type { Metadata } from "next";
import Link from "next/link";
import { SITE } from "@/lib/format";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: `${SITE.name}: how busy is your court?`, template: `%s | ${SITE.name}` },
  description: SITE.tagline,
  openGraph: { siteName: SITE.name, locale: "en_GB", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">
        <header className="border-b border-rule bg-surface">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="font-serif text-xl font-semibold tracking-tight">
              Court Check
            </Link>
            <nav className="flex gap-5 text-sm text-ink-2">
              <Link href="/crown-courts" className="hover:text-ink">
                Crown Courts
              </Link>
              <Link href="/sentencing" className="hover:text-ink">
                Sentencing
              </Link>
              <Link href="/about-the-data" className="hover:text-ink">
                About the data
              </Link>
            </nav>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-16 border-t border-rule bg-surface text-sm text-ink-2">
          <div className="mx-auto max-w-5xl space-y-2 px-4 py-8">
            <p>
              Court statistics: Ministry of Justice, Criminal court statistics quarterly. Sentencing: Ministry of Justice,
              Criminal Justice System statistics. Court details: GOV.UK Find a court or tribunal. All used under the{" "}
              <a className="link" href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">
                Open Government Licence v3.0
              </a>
              .
            </p>
            <p>
              Court Check is independent. It is not affiliated with HM Courts &amp; Tribunals Service or the Ministry of
              Justice, and nothing here is legal advice. Always follow the instructions in your court letter.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
