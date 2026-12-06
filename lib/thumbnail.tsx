import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// Generated post covers / social cards, rendered with next/og (Satori + resvg).
// One design is used for: the "Generate cover" button, automatic covers on publish,
// and Open Graph images for SEO.

export type ThumbnailInput = {
  title: string;
  tags?: string[];
  author?: string;
  readingMinutes?: number;
  /** Lines for the code/terminal panel. Empty hides the panel. */
  motif?: string[];
  /** Small label above the panel (e.g. a code language). */
  motifLabel?: string;
  /** Palette index; defaults to a stable hash of the title. */
  variant?: number;
};

export const THUMBNAIL_SIZE = { width: 1600, height: 900 } as const;
export const OG_SIZE = { width: 1200, height: 630 } as const;

export const PALETTES = [
  { name: "Evergreen", bg: "#14352d", mid: "#1f6f5c", accent: "#c9a86a" },
  { name: "Midnight", bg: "#16181d", mid: "#1f4f46", accent: "#7fc8a9" },
  { name: "Ember", bg: "#1b1416", mid: "#5b2430", accent: "#e8a87c" },
  { name: "Moss", bg: "#121614", mid: "#23402f", accent: "#a3d9a5" },
  { name: "Ocean", bg: "#14161c", mid: "#22335a", accent: "#8fb3ff" },
] as const;

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// ───────────────────────── content → motif ─────────────────────────

const decode = (s: string) =>
  s.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** Pick panel lines from the post: its first code block, else its section headings. */
export function extractMotif(html: string): { lines: string[]; label?: string } {
  const code = html.match(/<pre[^>]*><code(?: class="language-([a-z0-9+#-]+)")?[^>]*>([\s\S]*?)<\/code><\/pre>/i);
  if (code) {
    const lines = decode(code[2]).split("\n").map((l) => l.replace(/\t/g, "  ").trimEnd()).filter((l) => l.trim());
    if (lines.length) {
      // Drop common indentation so snippets don't start mid-panel.
      const indent = Math.min(...lines.map((l) => l.match(/^ */)![0].length));
      const label = code[1] && code[1] !== "plaintext" ? code[1] : undefined;
      return { lines: lines.slice(0, 7).map((l) => clip(l.slice(indent), 27)), label };
    }
  }
  const headings = [...html.matchAll(/<h2[^>]*>([\s\S]*?)<\/h2>/gi)].map((m) => decode(m[1]).trim()).filter(Boolean);
  if (headings.length >= 2) return { lines: headings.slice(0, 6).map((h) => `→ ${clip(h, 26)}`), label: "contents" };
  return { lines: [] };
}

// ───────────────────────── fonts ─────────────────────────

type Font = { name: string; data: ArrayBuffer; weight: 400 | 500 | 600 | 700; style: "normal" | "italic" };

// Bundled TTFs (SIL Open Font License, see assets/fonts/README.md). Satori can't read WOFF2,
// and reading from disk keeps rendering fast and independent of any font CDN.
const FONT_FILES: [file: string, name: string, weight: Font["weight"], style: Font["style"]][] = [
  ["Newsreader-Bold.ttf", "Serif", 700, "normal"],
  ["Newsreader-SemiBoldItalic.ttf", "Serif", 600, "italic"],
  ["JetBrainsMono-Medium.ttf", "Mono", 500, "normal"],
  ["Inter-SemiBold.ttf", "Sans", 600, "normal"],
];

let fontsPromise: Promise<Font[]> | null = null;

function loadFonts(): Promise<Font[]> {
  fontsPromise ??= Promise.all(
    FONT_FILES.map(async ([file, name, weight, style]) => {
      const buf = await readFile(join(process.cwd(), "assets", "fonts", file));
      return { name, weight, style, data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer };
    })
  ).catch((error) => {
    console.error("Thumbnail fonts missing, falling back to the default font", error);
    fontsPromise = null;
    return [];
  });
  return fontsPromise;
}

// ───────────────────────── render ─────────────────────────

function titleSize(title: string, wide: boolean) {
  const n = title.length;
  const base = n <= 22 ? 118 : n <= 38 ? 100 : n <= 56 ? 84 : 70;
  return wide ? Math.round(base * 1.12) : base;
}

export async function thumbnailResponse(input: ThumbnailInput, size: { width: number; height: number } = THUMBNAIL_SIZE) {
  const fonts = await loadFonts();
  const s = size.width / 1600; // design is authored at 1600 wide
  const p = PALETTES[(input.variant ?? hash(input.title)) % PALETTES.length];
  const title = clip(input.title.trim() || "Untitled", 90);
  const tags = (input.tags ?? []).slice(0, 3);
  const motif = (input.motif ?? []).slice(0, 7);
  const hasPanel = motif.length > 0;
  const meta = [input.author, input.readingMinutes ? `${input.readingMinutes} min read` : null].filter(Boolean).join("  ·  ");
  const px = (n: number) => Math.round(n * s);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", position: "relative", color: "#f5f1e8",
          backgroundColor: p.bg, backgroundImage: `linear-gradient(135deg, ${p.bg} 0%, ${p.mid} 100%)`, fontFamily: "Sans",
        }}
      >
        {/* glow + dot grid */}
        <div style={{ position: "absolute", top: px(-260), right: px(-200), width: px(900), height: px(900), borderRadius: 9999, display: "flex",
          backgroundImage: `radial-gradient(circle, ${p.accent}55 0%, ${p.accent}00 65%)` }} />
        <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, display: "flex", opacity: 0.08,
          backgroundImage: "radial-gradient(circle, #ffffff 1.5px, transparent 1.5px)", backgroundSize: `${px(28)}px ${px(28)}px` }} />

        <div style={{ display: "flex", width: "100%", height: "100%", padding: `${px(96)}px ${px(104)}px`, alignItems: "center", gap: px(64) }}>
          {/* left: text */}
          <div style={{ display: "flex", flexDirection: "column", flex: 1, height: "100%", justifyContent: "space-between" }}>
            <div style={{ display: "flex", fontSize: px(28), letterSpacing: px(5), color: p.accent, textTransform: "uppercase" }}>
              {tags.length ? tags.join("  ·  ") : "Postly"}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: px(24) }}>
              <div style={{ display: "flex", fontFamily: "Serif", fontWeight: 700, fontSize: px(titleSize(title, !hasPanel)), lineHeight: 1.04, letterSpacing: px(-1.5) }}>
                {title}
              </div>
              {meta && <div style={{ display: "flex", fontSize: px(30), color: "#f5f1e8", opacity: 0.75 }}>{meta}</div>}
            </div>
            <div style={{ display: "flex", alignItems: "baseline", fontFamily: "Serif", fontWeight: 700, fontSize: px(42) }}>
              Postly<span style={{ color: p.accent }}>.</span>
            </div>
          </div>

          {/* right: code / contents panel */}
          {hasPanel && (
            <div style={{ display: "flex", flexDirection: "column", width: px(560), padding: px(36), borderRadius: px(28), gap: px(18),
              backgroundColor: "rgba(0,0,0,0.28)", border: "1px solid rgba(255,255,255,0.10)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: px(12), marginBottom: px(6) }}>
                <div style={{ width: px(16), height: px(16), borderRadius: 9999, backgroundColor: "#ff5f57", display: "flex" }} />
                <div style={{ width: px(16), height: px(16), borderRadius: 9999, backgroundColor: "#febc2e", display: "flex" }} />
                <div style={{ width: px(16), height: px(16), borderRadius: 9999, backgroundColor: "#28c840", display: "flex" }} />
                {input.motifLabel && <div style={{ display: "flex", marginLeft: "auto", fontSize: px(22), color: p.accent, letterSpacing: px(2), textTransform: "uppercase" }}>{input.motifLabel}</div>}
              </div>
              {motif.map((line, i) => (
                <div key={i} style={{ display: "flex", fontFamily: "Mono", fontSize: px(28), whiteSpace: "pre", color: i % 2 ? p.accent : "#e9e4da" }}>
                  {line || " "}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    ),
    { ...size, ...(fonts.length ? { fonts } : {}) }
  );
}

/** Render to PNG bytes (for uploading as a post cover). */
export async function renderThumbnailPng(input: ThumbnailInput): Promise<ArrayBuffer> {
  return (await thumbnailResponse(input)).arrayBuffer();
}
