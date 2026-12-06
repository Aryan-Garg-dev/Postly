"use client";

import { useAction, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import type { Editor } from "@tiptap/react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckIcon, FileTextIcon, HashIcon, Loader2Icon, ScissorsIcon, SmileIcon, SparklesIcon, SpellCheckIcon,
  TypeIcon, WandSparklesIcon, XIcon, ZapIcon, ListPlusIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/format";
import { cn } from "@/lib/utils";

type Mode = "improve" | "shorten" | "expand" | "fix" | "friendly";
const MODES: { id: Mode; label: string; icon: typeof ZapIcon }[] = [
  { id: "improve", label: "Improve", icon: WandSparklesIcon },
  { id: "fix", label: "Fix grammar", icon: SpellCheckIcon },
  { id: "shorten", label: "Shorten", icon: ScissorsIcon },
  { id: "expand", label: "Expand", icon: ListPlusIcon },
  { id: "friendly", label: "Friendlier", icon: SmileIcon },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const toParagraphs = (text: string) => text.split(/\n{2,}/).map((p) => `<p>${esc(p.trim()).replace(/\n/g, "<br>")}</p>`).join("");

export function AiAssistant({
  editor, title, onTitle, onDescription, onTags, currentTags,
}: {
  editor: Editor | null;
  title: string;
  onTitle: (t: string) => void;
  onDescription: (d: string) => void;
  onTags: (tags: string[]) => void;
  currentTags: string[];
}) {
  const suggest = useAction(api.ai.suggest);
  const startImprove = useMutation(api.ai.startImprove);
  const [busy, setBusy] = useState<string | null>(null);
  const [titles, setTitles] = useState<string[]>([]);
  const [draft, setDraft] = useState<{ id: Id<"aiDrafts">; from: number; to: number; whole: boolean } | null>(null);
  const draftDoc = useQuery(api.ai.getDraft, draft ? { draftId: draft.id } : "skip");

  const text = () => editor?.getText({ blockSeparator: "\n\n" }) ?? "";

  const run = async (kind: "titles" | "tags" | "description" | "tldr") => {
    setBusy(kind);
    try {
      const items = await suggest({ kind, title, text: text() });
      if (!items.length) throw new Error("empty");
      if (kind === "titles") setTitles(items);
      if (kind === "description") { onDescription(items[0]); toast.success("Description added"); }
      if (kind === "tags") {
        const merged = [...new Set([...currentTags, ...items])].slice(0, 5);
        onTags(merged);
        toast.success(`Tags suggested: ${items.map((t) => "#" + t).join(" ")}`);
      }
      if (kind === "tldr" && editor) {
        editor.chain().focus().insertContentAt(0, `<blockquote><p><strong>TL;DR:</strong> ${esc(items[0])}</p></blockquote>`).run();
        toast.success("TL;DR added to the top");
      }
    } catch (e) {
      toast.error(errorMessage(e, "The assistant couldn't help with that right now"));
    } finally {
      setBusy(null);
    }
  };

  const improve = async (mode: Mode) => {
    if (!editor) return;
    const { from, to, empty } = editor.state.selection;
    const whole = empty;
    const source = whole ? text() : editor.state.doc.textBetween(from, to, "\n\n");
    setBusy(mode);
    try {
      const id = await startImprove({ text: source, mode });
      setDraft({ id, from, to, whole });
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't start the rewrite"));
    } finally {
      setBusy(null);
    }
  };

  const accept = () => {
    if (!editor || !draft || !draftDoc?.content) return;
    const html = toParagraphs(draftDoc.content);
    if (draft.whole) editor.chain().focus().setContent(html, { emitUpdate: true }).run();
    else editor.chain().focus().insertContentAt({ from: draft.from, to: draft.to }, html).run();
    setDraft(null);
    toast.success("Rewrite applied — Ctrl+Z to undo");
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <AiButton icon={TypeIcon} label="Titles" loading={busy === "titles"} onClick={() => run("titles")} />
        <AiButton icon={HashIcon} label="Tags" loading={busy === "tags"} onClick={() => run("tags")} />
        <AiButton icon={FileTextIcon} label="Description" loading={busy === "description"} onClick={() => run("description")} />
        <AiButton icon={ZapIcon} label="TL;DR" loading={busy === "tldr"} onClick={() => run("tldr")} />
      </div>

      <AnimatePresence>
        {titles.length > 0 && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="space-y-1.5 overflow-hidden">
            <p className="flex items-center justify-between text-xs font-medium text-muted-foreground">Pick a title <button type="button" onClick={() => setTitles([])} aria-label="Dismiss"><XIcon className="size-3.5" /></button></p>
            {titles.map((t) => (
              <button key={t} type="button" onClick={() => { onTitle(t); setTitles([]); }} className="block w-full rounded-lg border bg-background px-3 py-2 text-left text-sm transition-colors hover:border-primary hover:text-primary">
                {t}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div>
        <p className="mb-2 text-xs font-medium text-muted-foreground">Rewrite the selection (or whole post)</p>
        <div className="flex flex-wrap gap-1.5">
          {MODES.map((m) => (
            <button key={m.id} type="button" disabled={!!busy || !!draft} onClick={() => improve(m.id)}
              className="inline-flex items-center gap-1 rounded-full border bg-background px-2.5 py-1 text-xs transition-colors hover:border-primary hover:text-primary disabled:opacity-50">
              {busy === m.id ? <Loader2Icon className="size-3 animate-spin" /> : <m.icon className="size-3" />}{m.label}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {draft && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }} className="rounded-xl border border-primary/30 bg-primary/[0.04] p-3">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-primary">
              <SparklesIcon className="size-3.5" />{draftDoc?.status === "streaming" || !draftDoc ? "Writing…" : draftDoc.status === "error" ? "Something went wrong" : "Suggestion"}
            </p>
            <div className="max-h-64 overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed">
              {draftDoc?.content}
              {(draftDoc?.status === "streaming" || !draftDoc) && <span className="ml-0.5 inline-block h-3.5 w-1 animate-pulse bg-primary align-middle" />}
            </div>
            {draft.whole && draftDoc?.status === "done" && <p className="mt-2 text-[11px] text-muted-foreground">Applying replaces the whole post as plain paragraphs.</p>}
            <div className="mt-3 flex gap-2">
              <Button type="button" size="sm" onClick={accept} disabled={draftDoc?.status !== "done"}><CheckIcon />Apply</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setDraft(null)}>Discard</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function AiButton({ icon: Icon, label, loading, onClick }: { icon: typeof ZapIcon; label: string; loading: boolean; onClick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.96 }}
      onClick={onClick}
      disabled={loading}
      className={cn("flex items-center justify-center gap-1.5 rounded-lg border bg-background px-2 py-2 text-sm font-medium transition-colors hover:border-primary hover:text-primary disabled:opacity-60")}
    >
      {loading ? <Loader2Icon className="size-3.5 animate-spin" /> : <Icon className="size-3.5" />}{label}
    </motion.button>
  );
}
