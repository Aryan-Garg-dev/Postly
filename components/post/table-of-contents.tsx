"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import type { TocItem } from "@/lib/sanitize";
import { cn } from "@/lib/utils";

/** Sticky table of contents with scroll-spy. */
export function TableOfContents({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    const headings = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -70% 0px" }
    );
    headings.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [items]);

  if (items.length < 2) return null;
  return (
    <nav aria-label="Table of contents" className="text-sm">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">On this page</p>
      <ul className="relative space-y-1 border-l">
        {items.map((item) => (
          <li key={item.id} className="relative">
            {active === item.id && <motion.span layoutId="toc-active" className="absolute -left-px top-0 h-full w-0.5 bg-primary" transition={{ type: "spring", stiffness: 400, damping: 35 }} />}
            <a
              href={`#${item.id}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(item.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                history.replaceState(null, "", `#${item.id}`);
              }}
              className={cn("block py-1 pr-2 leading-snug transition-colors", item.level === 3 ? "pl-7" : "pl-4", active === item.id ? "font-medium text-foreground" : "text-muted-foreground hover:text-foreground")}
            >
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
