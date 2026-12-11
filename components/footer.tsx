import Link from "next/link";
import { Logo } from "@/components/logo";
import { SITE } from "@/lib/format";

const COLUMNS: { title: string; links: [string, string][] }[] = [
  {
    title: "Courts",
    links: [
      ["/crown-courts", "All Crown Courts"],
      ["/magistrates-courts", "All magistrates’ courts"],
      ["/county-courts", "All county courts"],
      ["/family-courts", "Family courts by area"],
      ["/courts/central-criminal-court", "Old Bailey"],
      ["/courts/snaresbrook-crown-court", "Snaresbrook Crown Court"],
      ["/courts/birmingham-crown-court", "Birmingham Crown Court"],
      ["/courts/westminster-magistrates-court", "Westminster Magistrates’ Court"],
    ],
  },
  {
    title: "Sentencing",
    links: [
      ["/sentencing", "Sentences by offence"],
      ["/sentencing-guidelines", "Sentencing guidelines"],
      ["/sentencing/drink-driving", "Drink driving"],
      ["/sentencing/speeding", "Speeding"],
      ["/sentencing/actual-bodily-harm", "Assault (ABH)"],
      ["/sentencing/shoplifting", "Shoplifting"],
    ],
  },
  {
    title: "About",
    links: [
      ["/about-the-data", "About the data"],
      ["/about-the-data#sources", "Sources and licence"],
    ],
  },
];

const link =
  "text-masthead-ink/80 transition-colors hover:text-masthead-ink hover:underline decoration-ribbon decoration-[1.5px] underline-offset-[3px]";

export function SiteFooter() {
  return (
    <footer className="mt-20 bg-masthead text-sm text-masthead-ink">
      <div aria-hidden className="h-[3px] bg-ribbon" />
      <div className="mx-auto max-w-5xl px-4 pb-8 pt-12">
        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[1.3fr_1fr_1fr_0.8fr]">
          <div className="col-span-2 md:col-span-1">
            <Link href="/" aria-label={`${SITE.name} home`} className="inline-block rounded-sm">
              <Logo />
            </Link>
            <p className="mt-4 max-w-xs font-serif text-lg leading-snug">
              Official court statistics for England and Wales.
            </p>
          </div>
          {COLUMNS.map((c) => (
            <nav key={c.title} aria-label={c.title}>
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-masthead-ink/60">{c.title}</h2>
              <ul className="mt-3 space-y-2">
                {c.links.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} className={link}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 grid gap-4 border-t border-masthead-ink/15 pt-6 text-xs leading-relaxed text-masthead-ink/65 md:grid-cols-2 md:gap-10">
          <p>
            Sources: Ministry of Justice criminal court and criminal justice statistics, GOV.UK Find a court or tribunal
            and the Sentencing Council, all used under the{" "}
            <a className={link} href="https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/">
              Open Government Licence v3.0
            </a>
            .
          </p>
          <p>
            {SITE.name} is independent. It is not affiliated with HM Courts &amp; Tribunals Service or the Ministry of
            Justice, and nothing here is legal advice. Always follow the instructions in your court letter.
          </p>
        </div>
      </div>
    </footer>
  );
}
