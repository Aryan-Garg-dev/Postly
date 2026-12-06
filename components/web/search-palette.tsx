"use client";

import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { SearchHit } from "@/convex/search";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "@/components/ui/command";
import { useDebounce } from "@/hooks/use-debounce";
import { useClientId } from "@/hooks/use-client-id";
import { useRouter } from "next/navigation";
import { useEffect, useState, createContext, useContext, useCallback } from "react";
import { BrainCircuitIcon, FileTextIcon, Loader2Icon, MessageCircleQuestionIcon, MoonIcon, PenLineIcon, SearchIcon, SparklesIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { Badge } from "@/components/ui/badge";

const PaletteContext = createContext<{ open: () => void }>({ open: () => {} });
export const useSearchPalette = () => useContext(PaletteContext);

/** ⌘K / Ctrl+K command palette with hybrid (keyword + semantic) search. */
export function SearchPaletteProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !isTyping(e.target)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const openPalette = useCallback(() => setOpen(true), []);
  return (
    <PaletteContext.Provider value={{ open: openPalette }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="overflow-hidden p-0 sm:max-w-xl top-[20%] translate-y-0" showCloseButton={false}>
          <DialogTitle className="sr-only">Search Postly</DialogTitle>
          <DialogDescription className="sr-only">Search posts by keyword or meaning, or run a command.</DialogDescription>
          {open && <PaletteBody close={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </PaletteContext.Provider>
  );
}

function isTyping(target: EventTarget | null) {
  const el = target as HTMLElement | null;
  return !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

function PaletteBody({ close }: { close: () => void }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const search = useAction(api.search.hybrid);
  const clientId = useClientId();
  const [query, setQuery] = useState("");
  const debounced = useDebounce(query.trim(), 280);
  const [state, setState] = useState<{ q: string; hits: SearchHit[]; semantic: boolean } | null>(null);
  const loading = debounced.length >= 2 && state?.q !== debounced;

  useEffect(() => {
    if (debounced.length < 2 || !clientId) return;
    let cancelled = false;
    search({ query: debounced, clientId })
      .then((r) => !cancelled && setState({ q: debounced, ...r }))
      .catch(() => !cancelled && setState({ q: debounced, hits: [], semantic: false }));
    return () => {
      cancelled = true;
    };
  }, [debounced, clientId, search]);

  const go = (href: string) => {
    close();
    router.push(href);
  };

  const hits = debounced.length >= 2 && state?.q === debounced ? state.hits : [];

  return (
    <Command shouldFilter={false} className="[&_[cmdk-input-wrapper]]:h-14">
      <CommandInput value={query} onValueChange={setQuery} placeholder="Search posts by keyword or by meaning…" />
      <CommandList className="max-h-[60vh]">
        {loading && (
          <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <Loader2Icon className="size-4 animate-spin" /> Searching…
          </div>
        )}
        {!loading && debounced.length >= 2 && hits.length === 0 && <CommandEmpty>No posts found for “{debounced}”.</CommandEmpty>}
        {hits.length > 0 && (
          <CommandGroup heading={state?.semantic ? "Posts · keyword + semantic" : "Posts"}>
            {hits.map((hit) => (
              <CommandItem key={hit._id} value={hit._id} onSelect={() => go(`/blog/${hit.slug}`)} className="items-start gap-3">
                <FileTextIcon className="mt-0.5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium">{hit.title}</span>
                    {hit.match.meaning && !hit.match.title && !hit.match.text && (
                      <Badge variant="secondary" className="gap-1 px-1.5 py-0 text-[10px]"><BrainCircuitIcon className="size-3!" />by meaning</Badge>
                    )}
                  </div>
                  <p className="line-clamp-2 text-xs text-muted-foreground">{hit.snippet ?? hit.summary ?? hit.excerpt}</p>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {debounced.length >= 2 && (
          <CommandGroup heading="Ask">
            <CommandItem value="ask" onSelect={() => go(`/ask?q=${encodeURIComponent(debounced)}`)}>
              <SparklesIcon className="text-primary" /> Ask the blog: “{debounced}”
            </CommandItem>
          </CommandGroup>
        )}
        <CommandSeparator />
        <CommandGroup heading="Go to">
          <CommandItem value="nav-blog" onSelect={() => go("/blog")}><SearchIcon />Browse all posts</CommandItem>
          <CommandItem value="nav-ask" onSelect={() => go("/ask")}><MessageCircleQuestionIcon />Ask this blog</CommandItem>
          <CommandItem value="nav-create" onSelect={() => go("/create")}><PenLineIcon />Write a new post</CommandItem>
          <CommandItem value="nav-theme" onSelect={() => { setTheme(resolvedTheme === "dark" ? "light" : "dark"); close(); }}>
            {resolvedTheme === "dark" ? <SunIcon /> : <MoonIcon />} Toggle theme
          </CommandItem>
        </CommandGroup>
      </CommandList>
      <div className="flex items-center justify-between border-t px-3 py-2 text-[11px] text-muted-foreground">
        <span>Semantic search understands meaning, not just words.</span>
        <span><kbd className="rounded border bg-muted px-1">↵</kbd> open · <kbd className="rounded border bg-muted px-1">esc</kbd> close</span>
      </div>
    </Command>
  );
}
