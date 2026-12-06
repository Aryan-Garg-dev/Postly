"use client";

import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AnimatePresence, motion } from "motion/react";
import { ArrowBigDownIcon, ArrowBigUpIcon } from "lucide-react";
import { useRouter, usePathname } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/format";

/** Up/down vote with optimistic updates and an animated score. */
export function VoteControl({ postId, score, orientation = "vertical" }: { postId: Id<"posts">; score: number; orientation?: "vertical" | "horizontal" }) {
  const { isAuthenticated } = useConvexAuth();
  const myVote = useQuery(api.votes.myVote, { postId }) ?? 0;
  const router = useRouter();
  const pathname = usePathname();

  const vote = useMutation(api.votes.vote).withOptimisticUpdate((store, { postId, value }) => {
    const before = store.getQuery(api.votes.myVote, { postId }) ?? 0;
    store.setQuery(api.votes.myVote, { postId }, value);
    for (const q of store.getAllQueries(api.posts.getBySlug)) {
      if (q.value && q.value._id === postId) {
        store.setQuery(api.posts.getBySlug, q.args, { ...q.value, score: q.value.score - before + value });
      }
    }
  });

  const cast = (dir: 1 | -1) => {
    if (!isAuthenticated) {
      toast("Sign in to vote", { action: { label: "Sign in", onClick: () => router.push(`/auth/login?next=${encodeURIComponent(pathname)}`) } });
      return;
    }
    const value = myVote === dir ? 0 : dir;
    vote({ postId, value }).catch((e) => toast.error(errorMessage(e, "Couldn't save your vote")));
  };

  return (
    <div className={cn("flex items-center gap-0.5 rounded-full border bg-card p-1 shadow-xs", orientation === "vertical" ? "flex-col" : "flex-row")}>
      <VoteButton active={myVote === 1} onClick={() => cast(1)} label="Upvote" tone="up">
        <ArrowBigUpIcon className={cn("size-5", myVote === 1 && "fill-current")} />
      </VoteButton>
      <div className="relative h-6 min-w-8 overflow-hidden text-center text-sm font-semibold tabular-nums" aria-live="polite" aria-label={`Score ${score}`}>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span key={score} initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ type: "spring", stiffness: 500, damping: 30 }} className="absolute inset-0 leading-6">
            {score}
          </motion.span>
        </AnimatePresence>
      </div>
      <VoteButton active={myVote === -1} onClick={() => cast(-1)} label="Downvote" tone="down">
        <ArrowBigDownIcon className={cn("size-5", myVote === -1 && "fill-current")} />
      </VoteButton>
    </div>
  );
}

function VoteButton({ active, onClick, label, tone, children }: { active: boolean; onClick: () => void; label: string; tone: "up" | "down"; children: React.ReactNode }) {
  return (
    <motion.button
      whileTap={{ scale: 0.8 }}
      whileHover={{ scale: 1.1 }}
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      className={cn(
        "flex size-9 items-center justify-center rounded-full transition-colors",
        active ? (tone === "up" ? "bg-primary/15 text-primary" : "bg-destructive/15 text-destructive") : "text-muted-foreground hover:bg-accent hover:text-foreground"
      )}
    >
      {children}
    </motion.button>
  );
}
