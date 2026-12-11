"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * `match`: path prefixes, or globs with `*` matching a whole path (e.g. "/courts/*-magistrates-court").
 * `wideOnly`: left out of the bar on phones (the footer still links to it).
 */
export type NavItem = { href: string; label: string; short?: string; match: string[]; wideOnly?: boolean };

function hits(pattern: string, path: string): boolean {
  if (!pattern.includes("*")) return path === pattern || path.startsWith(`${pattern}/`);
  const re = pattern
    .split("*")
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join("[^/]*");
  return new RegExp(`^${re}$`).test(path);
}

/** Masthead links, marking the section you're in: the item with the most specific matching pattern. */
export function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  let best: NavItem | null = null;
  let bestLen = -1;
  for (const n of items)
    for (const m of n.match)
      if (hits(m, path) && m.length > bestLen) {
        best = n;
        bestLen = m.length;
      }
  return <Links items={items} current={(n) => n === best} />;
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
            className={`relative shrink-0 py-1 transition-opacity hover:opacity-100 ${on ? "opacity-100" : "opacity-75"} ${n.wideOnly ? "hidden sm:block" : ""}`}
          >
            {n.short ? (
              <>
                <span className="sm:hidden">{n.short}</span>
                <span className="hidden sm:inline">{n.label}</span>
              </>
            ) : (
              n.label
            )}
            {/* Always rendered, toggled by class: the static 404 page is prerendered for a path
                that matches no link, so an element that came and went would break hydration there. */}
            <span
              aria-hidden
              className={`absolute inset-x-0 -bottom-[3px] h-[2px] origin-left bg-ribbon transition-transform ${on ? "scale-x-100" : "scale-x-0"}`}
            />
          </Link>
        );
      })}
    </>
  );
}
