import Link from "next/link";
import { sameBuilding } from "@/lib/buildings";

/** "Also in this building: …", linking the other courts that share a court's address. */
export function SameBuilding({ c }: { c: Parameters<typeof sameBuilding>[0] }) {
  const others = sameBuilding(c);
  if (!others.length) return null;
  return (
    <p className="mt-1 text-sm text-ink-2">
      Also in this building:{" "}
      {others.map((o, i) => (
        <span key={o.slug}>
          {i > 0 && (i === others.length - 1 ? " and " : ", ")}
          <Link href={`/courts/${o.slug}`} className="link">
            {o.name}
          </Link>
        </span>
      ))}
      .
    </p>
  );
}
