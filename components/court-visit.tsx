import { Section } from "@/components/ui";

type Phone = { label: string; number: string };

export type VisitableCourt = {
  address: { lines: string[]; town: string | null; postcode: string | null };
  lat: number | null;
  lon: number | null;
  openingTimes: { label: string; hours: string }[];
  facilities: { name: string; detail: string }[];
  govukSlug: string | null;
};

/**
 * Phone lines a visitor needs: drop fax, DX, repeats, and lines for the building's
 * other jurisdictions (`notFor`, e.g. /county|family|crown/ on a magistrates' page).
 */
export function usefulPhones(phones: Phone[], notFor: RegExp): Phone[] {
  const seen = new Set<string>();
  return phones.filter((p) => {
    const key = p.number.replace(/\s/g, "");
    if (/fax|^dx$/i.test(p.label) || notFor.test(p.label) || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** "09:00-17:00" -> "9am to 5pm"; anything else is left as published. */
export function tidyHours(h: string): string {
  const t = (hh: string, mm: string) => {
    const n = Number(hh);
    const suffix = n >= 12 ? "pm" : "am";
    const h12 = n % 12 || 12;
    return mm === "00" ? `${h12}${suffix}` : `${h12}:${mm}${suffix}`;
  };
  return h.replace(
    /\b(\d{1,2})[:.](\d{2})\s*(?:-|–|to)\s*(\d{1,2})[:.](\d{2})\b/g,
    (_, a, b, c2, d) => `${t(a, b)} to ${t(c2, d)}`,
  );
}

export function fullAddress(c: VisitableCourt): string {
  return [...c.address.lines, c.address.town, c.address.postcode].filter(Boolean).join(", ");
}

export function mapUrl(c: VisitableCourt): string | null {
  return c.lat != null ? `https://www.google.com/maps/search/?api=1&query=${c.lat},${c.lon}` : null;
}

export function govukUrl(c: VisitableCourt): string | null {
  return c.govukSlug ? `https://www.find-court-tribunal.service.gov.uk/courts/${c.govukSlug}` : null;
}

/** Address, opening times, phones, hearing lists and facilities. */
export function VisitingSection({ c, phones }: { c: VisitableCourt; phones: Phone[] }) {
  const map = mapUrl(c);
  const govuk = govukUrl(c);
  return (
    <Section id="visiting" title="Visiting the court">
      <div className="grid gap-8 md:grid-cols-[5fr_6fr]">
        <dl className="divide-y divide-rule self-start rounded-lg border border-rule bg-surface text-sm">
          <div className="px-4 py-3.5 sm:px-5">
            <dt className="eyebrow">Address</dt>
            <dd className="mt-1.5">
              {fullAddress(c)}
              {map && (
                <>
                  {" · "}
                  <a className="link" href={map}>
                    Map
                  </a>
                </>
              )}
            </dd>
          </div>
          {c.openingTimes.length > 0 && (
            <div className="px-4 py-3.5 sm:px-5">
              <dt className="eyebrow">Opening times</dt>
              <dd className="mt-1.5">
                <ul className="space-y-0.5">
                  {c.openingTimes.map((o, i) => (
                    // GOV.UK data can repeat a label with different hours (e.g. Crown vs County counter)
                    <li key={`${i}-${o.label}`} className="flex justify-between gap-4">
                      <span className="text-ink-2">{o.label}</span>
                      <span className="tabular">{tidyHours(o.hours)}</span>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          {phones.length > 0 && (
            <div className="px-4 py-3.5 sm:px-5">
              <dt className="eyebrow">Phone</dt>
              <dd className="mt-1.5">
                <ul className="space-y-0.5">
                  {phones.map((p, i) => (
                    <li key={`${i}-${p.number}`} className="flex justify-between gap-4">
                      <span className="text-ink-2">{p.label}</span>
                      <a className="link whitespace-nowrap tabular" href={`tel:${p.number.replace(/\s/g, "")}`}>
                        {p.number}
                      </a>
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
          <div className="px-4 py-3.5 sm:px-5">
            <dt className="eyebrow">Who’s in court today</dt>
            <dd className="mt-1.5">
              Hearing lists are published on the{" "}
              <a className="link" href="https://www.court-tribunal-hearings.service.gov.uk/">
                Court and Tribunal Hearings service
              </a>
              , usually the afternoon before.
            </dd>
          </div>
        </dl>
        {c.facilities.length > 0 && (
          <div className="text-sm">
            <h3 className="eyebrow">Facilities</h3>
            <ul className="mt-2 divide-y divide-rule">
              {c.facilities.map((f, i) => (
                <li key={`${i}-${f.name}`} className="py-2">
                  <span className="font-medium">{f.name}</span>
                  {f.detail && f.detail.toLowerCase() !== f.name.toLowerCase() && (
                    <span className="mt-0.5 block text-ink-2">{f.detail}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {govuk && (
        <p className="mt-4 text-sm text-ink-2">
          Details from{" "}
          <a className="link" href={govuk}>
            GOV.UK Find a court or tribunal
          </a>
          . Check there or with the court before you travel.
        </p>
      )}
    </Section>
  );
}
