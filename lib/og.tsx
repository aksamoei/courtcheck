import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Share cards (1200×630) in the site's brief-and-ribbon style. Satori needs
// static font files, so these come from assets/fonts rather than next/font.

export const OG_SIZE = { width: 1200, height: 630 };

const PAPER = "#f5f1e8";
const INK = "#1c1d22";
const INK_2 = "#4d4f57";
const RULE = "#ddd5c4";
const RIBBON = "#c8416e";

const fonts = Promise.all(
  [
    ["Newsreader-SemiBold.woff", "Newsreader", 600, "normal"],
    ["Newsreader-Italic.woff", "Newsreader", 400, "italic"],
    ["PublicSans-Medium.woff", "Public Sans", 500, "normal"],
  ].map(async ([file, name, weight, style]) => ({
    name: name as string,
    data: await readFile(join(process.cwd(), "assets/fonts", file as string)),
    weight: weight as 400 | 500 | 600,
    style: style as "normal" | "italic",
  })),
);

function Mark({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32">
      <rect width="32" height="32" rx="6" fill={INK} />
      <path d="M8 5h11l5 5v17H8z" fill={PAPER} />
      <path d="M19 5v5h5z" fill="#cfc6b3" />
      <path d="M11 11.5h5M11 14.5h3" stroke="#b9b09c" strokeWidth="1.4" strokeLinecap="round" />
      <path
        d="M10.4 18.4l4.2 4.2 11.6-12.8"
        fill="none"
        stroke={RIBBON}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export async function shareCard({
  eyebrow,
  title,
  stats = [],
  italic,
  titleSize: forcedSize,
}: {
  eyebrow: string;
  title: string;
  /** Up to three headline figures. */
  stats?: { label: string; value: string }[];
  /** Optional italic line under the title. */
  italic?: string;
  titleSize?: number;
}) {
  // Long titles step down; a title with an italic line under it steps down sooner.
  const titleSize =
    forcedSize ??
    (italic
      ? title.length > 30
        ? 60
        : title.length > 20
          ? 72
          : 84
      : title.length > 46
        ? 64
        : title.length > 30
          ? 76
          : 88);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: PAPER,
        color: INK,
        fontFamily: "Public Sans",
        position: "relative",
      }}
    >
      {/* the ribbon, across the top-right corner */}
      <div
        style={{
          position: "absolute",
          right: -90,
          top: 60,
          width: 420,
          height: 34,
          background: RIBBON,
          transform: "rotate(45deg)",
        }}
      />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, padding: "56px 72px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <Mark size={56} />
          <div style={{ fontFamily: "Newsreader", fontSize: 38, fontWeight: 600 }}>Court Check</div>
        </div>
        <div
          style={{
            marginTop: 40,
            fontSize: 22,
            letterSpacing: 2.5,
            textTransform: "uppercase",
            color: INK_2,
          }}
        >
          {eyebrow}
        </div>
        <div
          style={{
            marginTop: 10,
            fontFamily: "Newsreader",
            fontWeight: 600,
            fontSize: titleSize,
            lineHeight: 1.02,
            letterSpacing: -1.5,
            maxWidth: 960,
          }}
        >
          {title}
        </div>
        {italic && (
          <div style={{ marginTop: 12, fontFamily: "Newsreader", fontStyle: "italic", fontSize: 44, color: RIBBON }}>
            {italic}
          </div>
        )}
        {stats.length > 0 && (
          <div style={{ display: "flex", gap: 40, marginTop: "auto", marginBottom: 40, flexShrink: 0 }}>
            {stats.slice(0, 3).map((s) => (
              <div
                key={s.label}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  width: 330,
                  borderTop: `4px solid ${INK}`,
                  paddingTop: 14,
                }}
              >
                <div style={{ fontSize: 22, color: INK_2 }}>{s.label}</div>
                <div
                  style={{
                    fontFamily: "Newsreader",
                    fontWeight: 600,
                    fontSize: 58,
                    lineHeight: 1.1,
                    whiteSpace: "nowrap",
                  }}
                >
                  {s.value}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          height: 72,
          padding: "0 72px",
          background: INK,
          color: PAPER,
          fontSize: 24,
          borderTop: `5px solid ${RIBBON}`,
        }}
      >
        <div>courtcheck.co.uk</div>
        <div style={{ color: RULE }}>Official statistics, England and Wales</div>
      </div>
    </div>,
    { ...OG_SIZE, fonts: await fonts },
  );
}
