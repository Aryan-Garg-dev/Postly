"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { AnimatePresence, motion } from "motion/react";
import { HashIcon, XIcon } from "lucide-react";
import { useState } from "react";
import { normalizeTag, POST_LIMITS } from "@/convex/lib/richText";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";

/** Chip input with autocomplete from existing tags. Enter/comma adds, Backspace removes. */
export function TagInput({ value, onChange, invalid }: { value: string[]; onChange: (tags: string[]) => void; invalid?: boolean }) {
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const prefix = useDebounce(normalizeTag(text), 150);
  const suggestions = useQuery(api.posts.searchTags, focused ? { prefix } : "skip")?.filter((s) => !value.includes(s.name)) ?? [];
  const full = value.length >= POST_LIMITS.maxTags;

  const add = (raw: string) => {
    const tag = normalizeTag(raw);
    if (!tag || value.includes(tag) || full) return setText("");
    onChange([...value, tag]);
    setText("");
    setHighlight(0);
  };

  const showCreate = !!normalizeTag(text) && !suggestions.some((s) => s.name === normalizeTag(text));
  const options = [...(showCreate ? [{ name: normalizeTag(text), count: -1 }] : []), ...suggestions].slice(0, 8);

  return (
    <div className="relative">
      <div className={cn("flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border bg-background px-2 py-1.5 focus-within:ring-[3px] focus-within:ring-ring/40", invalid && "border-destructive")}>
        <AnimatePresence initial={false}>
          {value.map((tag) => (
            <motion.span key={tag} layout initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}
              className="inline-flex items-center gap-1 rounded-full bg-primary/10 py-0.5 pl-2.5 pr-1 text-sm text-primary">
              #{tag}
              <button type="button" onClick={() => onChange(value.filter((t) => t !== tag))} className="rounded-full p-0.5 hover:bg-primary/20" aria-label={`Remove ${tag}`}><XIcon className="size-3" /></button>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          value={text}
          disabled={full}
          onChange={(e) => {
            const raw = e.target.value;
            // Commas (typed or pasted) separate tags.
            if (raw.includes(",")) {
              const parts = raw.split(",");
              const rest = parts.pop() ?? "";
              const added = parts.map(normalizeTag).filter((t) => t && !value.includes(t));
              if (added.length) onChange([...new Set([...value, ...added])].slice(0, POST_LIMITS.maxTags));
              setText(rest);
            } else setText(raw);
            setHighlight(0);
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(options[highlight]?.name ?? text); }
            else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1));
            else if (e.key === "ArrowDown") { e.preventDefault(); setHighlight((h) => Math.min(h + 1, options.length - 1)); }
            else if (e.key === "ArrowUp") { e.preventDefault(); setHighlight((h) => Math.max(h - 1, 0)); }
          }}
          placeholder={full ? `Max ${POST_LIMITS.maxTags} tags` : value.length ? "Add another…" : "Add up to 5 tags…"}
          aria-label="Add tag"
          className="min-w-24 flex-1 bg-transparent px-1 text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      <AnimatePresence>
        {focused && !full && options.length > 0 && (
          <motion.ul initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }}
            className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border bg-popover p-1 shadow-lg" role="listbox">
            {options.map((o, i) => (
              <li key={o.name} role="option" aria-selected={i === highlight}>
                <button type="button" onMouseDown={(e) => { e.preventDefault(); add(o.name); }} onMouseEnter={() => setHighlight(i)}
                  className={cn("flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm", i === highlight && "bg-accent")}>
                  <HashIcon className="size-3.5 text-muted-foreground" />
                  {o.count < 0 ? <span>Create “{o.name}”</span> : <><span className="flex-1">{o.name}</span><span className="text-xs text-muted-foreground">{o.count} posts</span></>}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
