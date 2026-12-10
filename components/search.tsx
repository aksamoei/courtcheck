"use client";

import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";

export type SearchItem = { label: string; sub: string; href: string; kind: "Court" | "Offence"; terms: string };

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Court and offence finder: type a court, town, postcode area or offence. */
export function Search({ items, placeholder }: { items: SearchItem[]; placeholder: string }) {
  const router = useRouter();
  const id = useId();
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);

  const results = useMemo(() => {
    const words = norm(q).split(" ").filter(Boolean);
    if (!words.length) return [];
    return items
      .map((it) => {
        const hay = norm(`${it.label} ${it.terms}`);
        if (!words.every((w) => hay.includes(w))) return null;
        const starts = norm(it.label).startsWith(words[0]) ? 0 : 1;
        return { it, score: starts };
      })
      .filter((r) => r != null)
      .sort((a, b) => a.score - b.score || a.it.label.localeCompare(b.it.label))
      .slice(0, 7)
      .map((r) => r.it);
  }, [q, items]);

  const show = open && results.length > 0;
  const go = (href: string) => router.push(href);

  return (
    <div className="relative">
      <label htmlFor={`${id}-q`} className="sr-only">
        Search for a court or offence
      </label>
      <div className="flex items-center gap-3 rounded-md border-2 border-ink bg-surface px-4 py-3 shadow-[4px_4px_0_var(--ink)] focus-within:shadow-[4px_4px_0_var(--ribbon)]">
        <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0 text-ink-3" aria-hidden>
          <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M13 13l4.5 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input
          id={`${id}-q`}
          type="search"
          role="combobox"
          aria-expanded={show}
          aria-controls={`${id}-list`}
          aria-activedescendant={show ? `${id}-${active}` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (!show) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => (a + 1) % results.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => (a - 1 + results.length) % results.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              go(results[active].href);
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          className="w-full bg-transparent text-lg outline-none placeholder:text-ink-3 focus-visible:outline-none"
        />
      </div>
      {show && (
        <ul
          id={`${id}-list`}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-2 overflow-hidden rounded-md border-2 border-ink bg-surface shadow-[4px_4px_0_var(--ink)]"
        >
          {results.map((r, i) => (
            <li
              key={r.href}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault();
                go(r.href);
              }}
              onMouseEnter={() => setActive(i)}
              className={`flex cursor-pointer items-baseline justify-between gap-4 border-b border-rule px-4 py-2.5 last:border-b-0 ${
                i === active ? "bg-ribbon-soft" : ""
              }`}
            >
              <span>
                <span className="font-medium">{r.label}</span>
                <span className="ml-2 text-sm text-ink-2">{r.sub}</span>
              </span>
              <span className="eyebrow shrink-0">{r.kind}</span>
            </li>
          ))}
        </ul>
      )}
      {open && q.trim().length > 1 && results.length === 0 && (
        <p className="absolute inset-x-0 top-full z-20 mt-2 rounded-md border-2 border-ink bg-surface px-4 py-3 text-sm text-ink-2">
          No match. Try a town, such as &ldquo;Leeds&rdquo;, or an offence, such as &ldquo;speeding&rdquo;.
        </p>
      )}
    </div>
  );
}
