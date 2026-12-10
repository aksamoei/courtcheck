"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export type NavItem = { href: string; label: string; match: string[] };

/** Masthead links, marking the section you're in. */
export function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return <Links items={items} current={(n) => n.match.some((m) => path === m || path.startsWith(`${m}/`))} />;
}

/** Same links with no current marker: the server-rendered fallback. */
export function Links({ items, current = () => false }: { items: NavItem[]; current?: (n: NavItem) => boolean }) {
  return (
    <>
      {items.map((n) => {
        const on = current(n);
        return (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on ? "page" : undefined}
            className={`relative py-1 transition-opacity hover:opacity-100 ${on ? "opacity-100" : "opacity-75"}`}
          >
            {n.label}
            {on && <span aria-hidden className="absolute inset-x-0 -bottom-[3px] h-[2px] bg-ribbon" />}
          </Link>
        );
      })}
    </>
  );
}
