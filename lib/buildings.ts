// Server-side only: pulls in every court dataset.
import { getOpenCourts } from "@/lib/courts";
import { getCountyCourts } from "@/lib/county";
import { distanceKm, getMagsCourts } from "@/lib/magistrates";

type Place = {
  slug: string;
  name: string;
  address: { postcode: string | null };
  lat: number | null;
  lon: number | null;
};

const postcode = (c: Place) => (c.address.postcode ?? "").replace(/\s/g, "").toUpperCase();

/** Open courts of any kind at the same address: same postcode, and within 300 m where both have a location. */
export function sameBuilding(c: Place): { slug: string; name: string }[] {
  const pc = postcode(c);
  if (!pc) return [];
  const all: Place[] = [...getOpenCourts(), ...getMagsCourts(), ...getCountyCourts()];
  return all
    .filter((o) => o.slug !== c.slug && postcode(o) === pc)
    .filter((o) => {
      const km = distanceKm(c, o);
      return !Number.isFinite(km) || km <= 0.3;
    })
    .map((o) => ({ slug: o.slug, name: o.name }));
}
