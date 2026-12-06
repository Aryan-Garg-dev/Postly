import Link from "next/link";
import { Fragment, type ReactNode } from "react";

type Citation = { n: number; slug: string; title: string };

/**
 * Renders the assistant's light markdown (paragraphs, bullet/numbered lists, **bold**, `code`)
 * as React elements, turning [n] markers into citation links. No HTML injection.
 */
export function AnswerText({ text, citations }: { text: string; citations: Citation[] }) {
  const byN = new Map(citations.map((c) => [c.n, c]));
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="space-y-3 leading-relaxed">
      {blocks.map((block, bi) => {
        const lines = block.split("\n");
        const isList = lines.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l) || !l.trim());
        if (isList) {
          const ordered = /^\s*\d/.test(lines[0] ?? "");
          const items = lines.filter((l) => l.trim()).map((l) => l.replace(/^\s*([-*•]|\d+[.)])\s+/, ""));
          const List = ordered ? "ol" : "ul";
          return (
            <List key={bi} className={ordered ? "list-decimal space-y-1 pl-5" : "list-disc space-y-1 pl-5"}>
              {items.map((it, i) => <li key={i}>{inline(it, byN)}</li>)}
            </List>
          );
        }
        return <p key={bi}>{lines.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l, byN)}</Fragment>)}</p>;
      })}
    </div>
  );
}

function inline(text: string, byN: Map<number, Citation>): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*(.+?)\*\*|`([^`\n]+)`|\[(\d{1,2})\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<strong key={m.index}>{m[1]}</strong>);
    else if (m[2]) out.push(<code key={m.index} className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]">{m[2]}</code>);
    else {
      const c = byN.get(Number(m[3]));
      out.push(
        c ? (
          <Link key={m.index} href={`/blog/${c.slug}`} title={c.title} className="mx-0.5 inline-flex size-5 -translate-y-0.5 items-center justify-center rounded-full bg-primary/15 align-middle text-[10px] font-semibold text-primary no-underline transition-colors hover:bg-primary hover:text-primary-foreground">
            {m[3]}
          </Link>
        ) : (
          <sup key={m.index} className="text-muted-foreground">[{m[3]}]</sup>
        )
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
