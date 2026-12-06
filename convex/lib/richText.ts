// Shared between Convex functions and the Next.js app (pure string helpers, no deps).

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&#x27;": "'",
  "&nbsp;": " ",
};

/**
 * True if the string is HTML produced by the rich text editor. Tiptap output always
 * starts with a block element, so legacy plain text that merely contains "<b>" is
 * still treated as text.
 */
export function isHtml(value: string): boolean {
  return /^\s*<(p|h[1-6]|ul|ol|blockquote|pre|hr|table|img|div|figure)[\s/>]/i.test(value);
}

/** Convert editor HTML (or legacy plain text) to plain text for search, excerpts and validation. */
export function htmlToText(value: string): string {
  if (!isHtml(value)) return value.trim();
  return value
    .replace(/<(br|hr)\s*\/?>/gi, "\n")
    .replace(/<\/(p|h[1-6]|li|blockquote|pre|div|tr|figure)>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&(amp|lt|gt|quot|nbsp|#39|#x27);/g, (m) => ENTITIES[m] ?? m)
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

/** Short single-line excerpt. */
export function excerpt(text: string, max = 200): string {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length <= max ? flat : flat.slice(0, max).trimEnd() + "…";
}

export const POST_LIMITS = {
  titleMin: 3,
  titleMax: 80,
  contentTextMin: 10,
  contentHtmlMax: 200_000,
  descriptionMax: 160,
  maxTags: 5,
  tagMax: 24,
} as const;

export function countWords(text: string): number {
  const m = text.trim().match(/\S+/g);
  return m ? m.length : 0;
}

/** Minutes to read at ~230 words per minute, never less than 1. */
export function readingMinutes(words: number): number {
  return Math.max(1, Math.round(words / 230));
}

/** "Hello, World!" -> "hello-world". Falls back to "post" for titles with no latin chars. */
export function slugify(input: string): string {
  const slug = input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  // Cap at 60 chars, cutting at a word boundary when possible.
  const cut = slug.slice(0, 61).lastIndexOf("-");
  const capped = slug.length <= 60 ? slug : slug.slice(0, cut > 20 ? cut : 60);
  return capped.replace(/-+$/g, "") || "post";
}

/** "  React JS " -> "react-js". Returns "" for tags with nothing usable. */
export function normalizeTag(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/^#/, "")
    .replace(/[^a-z0-9+.#]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, POST_LIMITS.tagMax);
}

export function normalizeTags(tags: string[]): string[] {
  return [...new Set(tags.map(normalizeTag).filter(Boolean))].slice(0, POST_LIMITS.maxTags);
}

/** Split text into sentences (keeps the terminator). */
export function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+(?=[^\s])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Greedy sentence-packing into chunks of at most `max` characters. A sentence
 * longer than `max` is hard-split on word boundaries. Used for embeddings
 * (with overlap) and for TTS requests (Deepgram's limit is 2000 chars).
 */
export function chunkText(text: string, max: number, overlapSentences = 0): string[] {
  const sentences: string[] = [];
  for (const s of splitSentences(text)) {
    if (s.length <= max) {
      sentences.push(s);
      continue;
    }
    let rest = s;
    while (rest.length > max) {
      let cut = rest.lastIndexOf(" ", max);
      if (cut <= 0) cut = max;
      sentences.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) sentences.push(rest);
  }

  const chunks: string[] = [];
  let current: string[] = [];
  let length = 0;
  for (const s of sentences) {
    if (length + s.length + (current.length ? 1 : 0) > max && current.length) {
      chunks.push(current.join(" "));
      const carry = overlapSentences > 0 ? current.slice(-overlapSentences) : [];
      const carryLen = carry.join(" ").length;
      // Only carry overlap when it leaves room for the next sentence.
      if (carry.length && carryLen + s.length + 1 <= max) {
        current = [...carry];
        length = carryLen;
      } else {
        current = [];
        length = 0;
      }
    }
    length += s.length + (current.length ? 1 : 0);
    current.push(s);
  }
  if (current.length) chunks.push(current.join(" "));
  return chunks;
}

/**
 * Reciprocal-rank fusion: merge several ranked id lists into one ranking.
 * score(id) = Σ 1 / (k + rank). Ties keep first-seen order.
 */
export function reciprocalRankFusion<T extends string>(lists: T[][], k = 60): T[] {
  const scores = new Map<T, number>();
  for (const list of lists) {
    list.forEach((id, rank) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + rank + 1));
    });
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

/** Hacker-News style decay used for the "Trending" sort. */
export function trendingScore(score: number, publishedAt: number, now: number): number {
  const hours = Math.max(0, (now - publishedAt) / 3_600_000);
  return (score + 1) / Math.pow(hours + 2, 1.5);
}

/**
 * Defense in depth for content that reaches Convex without going through the
 * app's sanitizer (mutations are public endpoints). Rendering always sanitizes
 * again, this just keeps obviously hostile markup out of storage.
 */
export function looksUnsafeHtml(html: string): boolean {
  return /<\s*\/?\s*(script|iframe|object|embed|style|link|meta|form|svg)\b|\son[a-z]+\s*=|(?:java|vb)script\s*:|data\s*:\s*text\/html/i.test(html);
}
