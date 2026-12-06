"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpIcon, BookOpenIcon, Loader2Icon, PlusIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useClientId } from "@/hooks/use-client-id";
import { errorMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AnswerText } from "./answer-text";
import { Button } from "@/components/ui/button";

const SUGGESTIONS = [
  "What topics does this blog cover?",
  "Summarize the most recent post",
  "How can I make my website faster?",
  "Recommend a post for a beginner",
];

export function AskChat({ initialQuestion, compact, showHistory }: { initialQuestion?: string; compact?: boolean; showHistory?: boolean }) {
  const clientId = useClientId();
  const [threadId, setThreadId] = useState<Id<"chatThreads"> | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const ask = useMutation(api.chat.ask);
  const deleteThread = useMutation(api.chat.deleteThread);
  const features = useQuery(api.ai.isEnabled);
  const messages = useQuery(api.chat.listMessages, threadId && clientId ? { threadId, clientId } : "skip");
  const threads = useQuery(api.chat.listThreads, showHistory && clientId ? { clientId } : "skip");
  const scroller = useRef<HTMLDivElement>(null);
  const sentInitial = useRef(false);

  const busy = sending || messages?.some((m) => m.status === "streaming");

  const send = async (question: string) => {
    const q = question.trim();
    if (!q || !clientId || busy) return;
    setSending(true);
    setInput("");
    try {
      const res = await ask({ question: q, clientId, threadId: threadId ?? undefined });
      setThreadId(res.threadId);
    } catch (e) {
      setInput(q);
      toast.error(errorMessage(e, "Couldn't send your question"));
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (initialQuestion && clientId && !sentInitial.current) {
      sentInitial.current = true;
      void send(initialQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion, clientId]);

  // Keep the newest tokens in view while streaming.
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const empty = !threadId || !messages || messages.length === 0;

  return (
    <div className={cn("flex h-full min-h-0 gap-6", compact ? "flex-col" : "")}>
      {showHistory && (
        <aside className="hidden w-60 shrink-0 flex-col gap-2 md:flex">
          <Button variant="outline" onClick={() => setThreadId(null)} className="justify-start"><PlusIcon />New chat</Button>
          <div className="mt-2 space-y-0.5 overflow-y-auto">
            {threads?.map((t) => (
              <div key={t._id} className={cn("group flex items-center rounded-lg text-sm", t._id === threadId ? "bg-accent" : "hover:bg-accent/60")}>
                <button onClick={() => setThreadId(t._id)} className="min-w-0 flex-1 truncate px-3 py-2 text-left">{t.title}</button>
                <button
                  onClick={() => clientId && deleteThread({ threadId: t._id, clientId }).then(() => t._id === threadId && setThreadId(null))}
                  className="mr-1 rounded p-1 text-muted-foreground opacity-0 hover:text-destructive group-hover:opacity-100" aria-label="Delete conversation"
                ><Trash2Icon className="size-3.5" /></button>
              </div>
            ))}
          </div>
        </aside>
      )}

      <div className="flex min-h-0 flex-1 flex-col">
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto pr-1">
          {empty ? (
            <div className={cn("flex flex-col items-center text-center", compact ? "py-6" : "py-16")}>
              <motion.div initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 220, damping: 12 }}
                className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <SparklesIcon className="size-7" />
              </motion.div>
              <h2 className={cn("mt-4 font-semibold", compact ? "text-xl" : "text-3xl")}>Ask anything about this blog</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">Answers come only from published posts, with numbered citations you can click.</p>
              {features && !features.ai && <p className="mt-3 rounded-lg bg-chart-4/10 px-3 py-1.5 text-xs">The assistant isn&apos;t configured on this server yet.</p>}
              <div className="mt-6 flex max-w-lg flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s, i) => (
                  <motion.button key={s} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }}
                    onClick={() => send(s)} className="rounded-full border bg-card px-3 py-1.5 text-sm transition-colors hover:border-primary hover:text-primary">
                    {s}
                  </motion.button>
                ))}
              </div>
            </div>
          ) : (
            <ul className="space-y-6 py-2">
              <AnimatePresence initial={false}>
                {messages.map((m) => (
                  <motion.li key={m._id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                    {m.role === "user" ? (
                      <div className="max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-primary-foreground">{m.content}</div>
                    ) : (
                      <div className="flex max-w-[92%] gap-3">
                        <div className="mt-1 flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><SparklesIcon className="size-3.5" /></div>
                        <div className={cn("min-w-0 text-[15px]", m.status === "error" && "text-destructive")}>
                          {m.content ? (
                            <AnswerText text={m.content} citations={m.citations} />
                          ) : (
                            <span className="inline-flex items-center gap-1 py-2" aria-label="Thinking">
                              {[0, 1, 2].map((i) => (
                                <motion.span key={i} className="size-1.5 rounded-full bg-muted-foreground" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
                              ))}
                            </span>
                          )}
                          {m.status === "streaming" && m.content && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-primary align-middle" />}
                          {m.citations.length > 0 && m.status === "done" && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-3 flex flex-col gap-1.5">
                              <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Sources</span>
                              {m.citations.map((c) => (
                                <Link key={c.n} href={`/blog/${c.slug}`} className="group inline-flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm transition-colors hover:border-primary">
                                  <span className="flex size-5 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">{c.n}</span>
                                  <BookOpenIcon className="size-3.5 text-muted-foreground" />
                                  <span className="truncate group-hover:text-primary">{c.title}</span>
                                </Link>
                              ))}
                            </motion.div>
                          )}
                        </div>
                      </div>
                    )}
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="relative mt-4 rounded-2xl border bg-card p-2 shadow-sm focus-within:ring-[3px] focus-within:ring-ring/40">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(input); } }}
            placeholder="Ask a question about the posts…"
            aria-label="Your question"
            rows={compact ? 1 : 2}
            maxLength={1000}
            className="w-full resize-none bg-transparent px-2 py-1.5 pr-12 text-[15px] outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" size="icon" disabled={!input.trim() || busy || !clientId} className="absolute bottom-2 right-2 rounded-xl" aria-label="Send">
            {busy ? <Loader2Icon className="animate-spin" /> : <ArrowUpIcon />}
          </Button>
        </form>
        {threadId && !compact && (
          <button onClick={() => setThreadId(null)} className="mt-2 self-center text-xs text-muted-foreground hover:text-foreground md:hidden">Start a new chat</button>
        )}
      </div>
    </div>
  );
}
