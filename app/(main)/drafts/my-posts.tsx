"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { PostCard } from "@/convex/posts";
import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { EyeIcon, FileTextIcon, PencilIcon, PenLineIcon, Trash2Icon, ArrowBigUpIcon, MessageSquareIcon } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { compactNumber, errorMessage, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export function MyPosts() {
  const data = useQuery(api.posts.myPosts);
  const [tab, setTab] = useState<"drafts" | "published">("drafts");
  const list = data?.[tab] ?? [];

  return (
    <div className="py-12">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-5xl font-semibold">My posts</h1>
          <p className="mt-2 text-muted-foreground">Drafts autosave as you write. Publish when you&apos;re ready.</p>
        </div>
        <Link href="/create" className={buttonVariants()}><PenLineIcon />New post</Link>
      </div>

      <div role="tablist" className="mb-6 inline-flex rounded-xl border bg-card p-1">
        {(["drafts", "published"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("relative rounded-lg px-4 py-1.5 text-sm font-medium capitalize", tab === t ? "text-primary-foreground" : "text-muted-foreground")}>
            {tab === t && <motion.span layoutId="mine-tab" className="absolute inset-0 rounded-lg bg-primary" />}
            <span className="relative">{t} {data && <span className="opacity-70">({data[t].length})</span>}</span>
          </button>
        ))}
      </div>

      {data === undefined ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}</div>
      ) : list.length === 0 ? (
        <div className="rounded-2xl border border-dashed py-20 text-center">
          <FileTextIcon className="mx-auto size-8 text-muted-foreground" />
          <p className="mt-3 text-muted-foreground">{tab === "drafts" ? "No drafts. Start something new!" : "Nothing published yet."}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          <AnimatePresence initial={false}>
            {list.map((p, i) => <Row key={p._id} post={p} index={i} />)}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

function Row({ post, index }: { post: PostCard; index: number }) {
  const deletePost = useMutation(api.posts.deletePost);
  return (
    <motion.li layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: index * 0.03 } }} exit={{ opacity: 0, x: -20 }}
      className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-xs transition-shadow hover:shadow-md sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <Link href={post.status === "draft" ? `/blog/${post.slug}/edit` : `/blog/${post.slug}`} className="font-serif text-xl font-semibold hover:text-primary">{post.title}</Link>
        <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">{post.description ?? post.excerpt}</p>
        <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
          <span>{post.status === "draft" ? "Edited" : "Published"} {timeAgo(post.status === "draft" ? post.updatedAt : post.publishedAt)}</span>
          {post.status === "published" && (
            <>
              <span className="inline-flex items-center gap-1"><EyeIcon className="size-3" />{compactNumber(post.views)}</span>
              <span className="inline-flex items-center gap-0.5"><ArrowBigUpIcon className="size-3.5" />{post.score}</span>
              <span className="inline-flex items-center gap-1"><MessageSquareIcon className="size-3" />{post.commentCount}</span>
            </>
          )}
        </div>
      </div>
      <div className="flex gap-2">
        <Link href={`/blog/${post.slug}`} className={buttonVariants({ variant: "ghost", size: "sm" })}><EyeIcon />View</Link>
        <Link href={`/blog/${post.slug}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}><PencilIcon />Edit</Link>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label="Delete"><Trash2Icon /></Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete “{post.title}”?</AlertDialogTitle>
              <AlertDialogDescription>This permanently deletes the post and everything attached to it. This can&apos;t be undone.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction className="bg-destructive text-white hover:bg-destructive/90"
                onClick={() => deletePost({ postId: post._id }).then(() => toast.success("Post deleted")).catch((e) => toast.error(errorMessage(e)))}>
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </motion.li>
  );
}
