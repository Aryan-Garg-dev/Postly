"use client";

import { useAuthState } from "@/hooks/use-auth-state";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { commentSchema } from "@/app/schemas/comments";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { AnimatePresence, motion } from "motion/react";
import { Loader2Icon, MessageSquareIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import type z from "zod";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, FieldError } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { errorMessage, initials, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export default function CommentSection({ postId, postAuthorId, count }: { postId: Id<"posts">; postAuthorId: string; count: number }) {
  const { results, status, loadMore } = usePaginatedQuery(api.comments.getCommentsByPostId, { postId }, { initialNumItems: 10 });
  const { isAuthenticated, isLoading } = useAuthState();
  const me = useQuery(api.auth.getCurrentUser);
  const deleteComment = useMutation(api.comments.deleteComment);

  return (
    <section id="comments" aria-labelledby="comments-heading" className="scroll-mt-24">
      <h2 id="comments-heading" className="flex items-center gap-2 text-2xl font-semibold">
        <MessageSquareIcon className="size-5 text-primary" />
        Discussion
        <span className="text-base font-normal text-muted-foreground">({count})</span>
      </h2>

      <div className="mt-6">
        {isLoading ? null : isAuthenticated ? <CommentForm postId={postId} /> : <SignInPrompt />}
      </div>

      <ul className="mt-8 space-y-1">
        <AnimatePresence initial={false}>
          {results.map((c) => {
            const canDelete = !!me && (me._id === c.authorId || me._id === postAuthorId);
            return (
              <motion.li
                key={c._id}
                layout
                initial={{ opacity: 0, y: -8, backgroundColor: "color-mix(in oklch, var(--primary) 12%, transparent)" }}
                animate={{ opacity: 1, y: 0, backgroundColor: "rgba(0,0,0,0)" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.4, backgroundColor: { duration: 1.6 } }}
                className="group flex gap-3 rounded-xl p-3"
              >
                <Avatar className="size-9 border">
                  <AvatarFallback className="bg-primary/10 text-xs text-primary">{initials(c.authorName)}</AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium">{c.authorName}</span>
                    {c.authorId === postAuthorId && <span className="rounded bg-primary/10 px-1.5 text-[10px] font-semibold uppercase tracking-wide text-primary">Author</span>}
                    <span className="text-muted-foreground" title={new Date(c._creationTime).toLocaleString()}>{timeAgo(c._creationTime)}</span>
                    {canDelete && (
                      <button
                        onClick={() => deleteComment({ commentId: c._id }).then(() => toast.success("Comment deleted")).catch((e) => toast.error(errorMessage(e)))}
                        className="ml-auto rounded p-1 text-muted-foreground opacity-0 transition hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                        aria-label="Delete comment"
                      >
                        <Trash2Icon className="size-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="mt-1 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-foreground/90">{c.content}</p>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>

      {status === "LoadingFirstPage" && <p className="py-6 text-center text-sm text-muted-foreground"><Loader2Icon className="mr-2 inline size-4 animate-spin" />Loading comments…</p>}
      {status !== "LoadingFirstPage" && results.length === 0 && (
        <p className="rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">No comments yet. Start the conversation.</p>
      )}
      {(status === "CanLoadMore" || status === "LoadingMore") && (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => loadMore(10)} disabled={status === "LoadingMore"}>
            {status === "LoadingMore" && <Loader2Icon className="size-4 animate-spin" />} Show more comments
          </Button>
        </div>
      )}
    </section>
  );
}

function SignInPrompt() {
  const pathname = usePathname();
  return (
    <div className="flex flex-col items-center justify-between gap-3 rounded-xl border bg-card p-5 sm:flex-row">
      <p className="text-sm text-muted-foreground">Join the discussion — sign in to leave a comment.</p>
      <div className="flex gap-2">
        <Link href={`/auth/login?next=${encodeURIComponent(pathname + "#comments")}`} className={buttonVariants({ size: "sm" })}>Sign in</Link>
        <Link href="/auth/sign-up" className={buttonVariants({ size: "sm", variant: "outline" })}>Create account</Link>
      </div>
    </div>
  );
}

function CommentForm({ postId }: { postId: Id<"posts"> }) {
  const createComment = useMutation(api.comments.createComment);
  const form = useForm({ resolver: zodResolver(commentSchema), defaultValues: { content: "" } });
  const content = useWatch({ control: form.control, name: "content" });

  const onSubmit = async ({ content }: z.infer<typeof commentSchema>) => {
    try {
      await createComment({ content, postId });
      form.reset();
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't post your comment"));
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="rounded-xl border bg-card p-3 shadow-xs focus-within:ring-[3px] focus-within:ring-ring/40">
      <Controller name="content" control={form.control} render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid}>
          <Textarea
            {...field}
            aria-label="Write a comment"
            aria-invalid={fieldState.invalid}
            placeholder="Share your thoughts…"
            className="min-h-20 resize-none border-0 bg-transparent p-1 shadow-none focus-visible:ring-0"
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) form.handleSubmit(onSubmit)();
            }}
          />
          {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
        </Field>
      )} />
      <div className="mt-2 flex items-center justify-between">
        <span className={cn("text-xs text-muted-foreground", content.length > 2000 && "text-destructive")}>{content.length}/2000 · Ctrl+Enter to post</span>
        <Button size="sm" disabled={form.formState.isSubmitting || content.trim().length < 2}>
          {form.formState.isSubmitting && <Loader2Icon className="size-4 animate-spin" />} Comment
        </Button>
      </div>
    </form>
  );
}
