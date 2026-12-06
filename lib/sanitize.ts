import sanitizeHtml from "sanitize-html";
import { createLowlight, common } from "lowlight";
import { toHtml } from "hast-util-to-html";
import { isHtml, slugify } from "@/convex/lib/richText";

const lowlight = createLowlight(common);

// Images may only come from our own Convex storage.
const STORAGE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_CONVEX_URL ?? "").hostname;
  } catch {
    return "";
  }
})();

// Allow exactly what the Tiptap editor can produce, nothing else.
const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    "p", "br", "h2", "h3", "h4", "strong", "b", "em", "i", "u", "s", "mark", "sub", "sup",
    "code", "pre", "blockquote", "ul", "ol", "li", "a", "hr", "img",
    "table", "thead", "tbody", "tr", "th", "td", "colgroup", "col",
    "label", "input", "div", "span",
  ],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    img: ["src", "alt", "title", "width", "height", "data-excalidraw"],
    code: ["class"],
    pre: ["class"],
    ul: ["data-type"],
    li: ["data-type", "data-checked"],
    input: ["type", "checked", "disabled"],
    th: ["colspan", "rowspan", "colwidth"],
    td: ["colspan", "rowspan", "colwidth"],
    col: ["style"],
    p: ["style"],
    h2: ["style"], h3: ["style"], h4: ["style"],
    mark: ["data-color"],
  },
  allowedClasses: {
    code: [/^language-[a-z0-9+#-]+$/],
  },
  allowedStyles: {
    "*": { "text-align": [/^(left|right|center|justify)$/] },
    col: { "min-width": [/^\d+px$/], width: [/^\d+px$/] },
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["https", "http"] },
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", { target: "_blank", rel: "noopener noreferrer nofollow" }),
    // Task-list checkboxes are display-only in posts.
    input: (tagName, attribs) => ({
      tagName,
      attribs: attribs.type === "checkbox" ? { type: "checkbox", disabled: "", ...(attribs.checked !== undefined ? { checked: "" } : {}) } : {},
    }),
    img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: "lazy" } }),
  },
  exclusiveFilter: (frame) => {
    if (frame.tag === "img") {
      try {
        const host = new URL(frame.attribs.src ?? "").hostname;
        return !STORAGE_HOST || host !== STORAGE_HOST;
      } catch {
        return true;
      }
    }
    if (frame.tag === "input") return frame.attribs.type !== "checkbox";
    return false;
  },
};
// `loading` is added by our own transform after filtering.
(OPTIONS.allowedAttributes as Record<string, string[]>).img.push("loading");

export function sanitizePostHtml(html: string): string {
  // Drop the empty trailing paragraphs Tiptap leaves behind.
  return sanitizeHtml(html, OPTIONS).replace(/(<p>\s*<\/p>)+$/, "");
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const decodeHtml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

export type TocItem = { id: string; text: string; level: 2 | 3 };

/** Give h2/h3 stable ids (for the table of contents) and collect them. */
function addHeadingIds(html: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  const used = new Map<string, number>();
  const out = html.replace(/<h([23])((?:\s[^>]*)?)>([\s\S]*?)<\/h\1>/g, (_m, level: string, attrs: string, inner: string) => {
    const text = decodeHtml(inner.replace(/<[^>]+>/g, "")).trim();
    if (!text) return _m;
    const base = slugify(text);
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    const id = n ? `${base}-${n + 1}` : base;
    toc.push({ id, text, level: Number(level) as 2 | 3 });
    return `<h${level}${attrs} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, toc };
}

/** Server-side syntax highlighting for code blocks (output is generated, so it's safe). */
function highlightCode(html: string): string {
  return html.replace(/<pre><code(?: class="language-([a-z0-9+#-]+)")?>([\s\S]*?)<\/code><\/pre>/g, (_m, lang: string | undefined, body: string) => {
    const code = decodeHtml(body);
    try {
      const tree = lang && lowlight.registered(lang) ? lowlight.highlight(lang, code) : lowlight.highlightAuto(code);
      // Only label blocks whose language the author picked; auto-detection is a guess.
      const cls = lang ? ` class="hljs language-${lang}"` : ` class="hljs"`;
      return `<pre data-language="${escapeHtml(lang ?? "text")}"><code${cls}>${toHtml(tree)}</code></pre>`;
    } catch {
      return _m;
    }
  });
}

/** Safe HTML + table of contents for rendering a post. Legacy plain-text posts become paragraphs. */
export function renderPost(content: string): { html: string; toc: TocItem[] } {
  if (!isHtml(content)) {
    const html = content
      .split(/\n{2,}/)
      .map((para) => `<p>${escapeHtml(para).replace(/\n/g, "<br>")}</p>`)
      .join("");
    return { html, toc: [] };
  }
  const { html, toc } = addHeadingIds(sanitizePostHtml(content));
  return { html: highlightCode(html), toc };
}

/** Back-compat helper. */
export function renderPostHtml(content: string): string {
  return renderPost(content).html;
}
