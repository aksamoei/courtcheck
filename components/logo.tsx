/** The Court Check mark: a folded brief with a ribbon-pink tick. */
export function LogoMark({ className = "h-7 w-7", background = false }: { className?: string; background?: boolean }) {
  return (
    <svg viewBox={background ? "0 0 32 32" : "5 3 23 26"} className={className} aria-hidden focusable="false">
      {background && <rect width="32" height="32" rx="6" fill="var(--masthead)" />}
      <path d="M8 5h11l5 5v17H8z" fill="var(--masthead-ink)" />
      <path d="M19 5v5h5z" fill="#cfc6b3" />
      <path d="M11 11.5h5M11 14.5h3" stroke="#b9b09c" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M10.4 18.4l4.2 4.2 11.6-12.8"
        fill="none"
        stroke="var(--ribbon)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <LogoMark className="h-8 w-8" />
      <span className="font-serif text-[1.35rem] font-semibold leading-none tracking-tight">Court Check</span>
    </span>
  );
}
