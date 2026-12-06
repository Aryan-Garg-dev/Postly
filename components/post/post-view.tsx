"use client";

import { useAuthState } from "@/hooks/use-auth-state";
import { Preloaded, usePreloadedQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import { ArrowLeftIcon, CalendarIcon, ClockIcon, EyeIcon, MessageSquareIcon, SparklesIcon, FileWarningIcon } from "lucide-react";
import type { TocItem } from "@/lib/sanitize";
import { compactNumber, formatDate, initials } from "@/lib/format";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { buttonVariants } from "@/components/ui/button";
import { FALLBACK_COVER, TagChip } from "@/components/web/post-card";
import CommentSection from "@/components/web/comment-section";
import PostPresence from "@/components/web/post-presence";
import { VoteControl } from "./vote-control";
import { ListenPlayer } from "./listen-player";
import { ShareButton } from "./share-button";
import { TableOfContents } from "./table-of-contents";
import { ReadingProgress } from "./reading-progress";
import { ViewTracker } from "./view-tracker";
import { RelatedPosts } from "./related-posts";
import { AuthorActions } from "./author-actions";
import { AskLauncher } from "@/components/ask/ask-launcher";

export function PostView({ preloaded, html, toc }: { preloaded: Preloaded<typeof api.posts.getBySlug>; html: string; toc: TocItem[] }) {
  const post = usePreloadedQuery(preloaded);
  const { isAuthenticated } = useAuthState();
  if (!post) {
    return <div className="py-32 text-center text-muted-foreground">This post is no longer available.</div>;
  }
  const isDraft = post.status === "draft";

  return (
    <>
      <ReadingProgress />
      {!isDraft && <ViewTracker postId={post._id} />}
      <article className="py-8">
        {isDraft && (
          <div className="mx-auto mb-6 flex max-w-3xl items-center gap-2 rounded-xl border border-chart-4/40 bg-chart-4/10 px-4 py-2 text-sm">
            <FileWarningIcon className="size-4 text-chart-4" /> Draft preview — only you can see this.
            <Link href={`/blog/${post.slug}/edit`} className="ml-auto font-medium text-primary hover:underline">Continue editing</Link>
          </div>
        )}

        <motion.header initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="mx-auto max-w-3xl">
          <div className="mb-6 flex items-center justify-between gap-3">
            <Link href="/blog" className={buttonVariants({ variant: "ghost", size: "sm", className: "-ml-3" })}><ArrowLeftIcon />All posts</Link>
            <AuthorActions postId={post._id} authorId={post.authorId} slug={post.slug} />
          </div>
          {post.tags.length > 0 && <div className="mb-4 flex flex-wrap gap-2">{post.tags.map((t) => <TagChip key={t} tag={t} />)}</div>}
          <h1 className="text-4xl font-semibold leading-[1.1] sm:text-5xl lg:text-6xl">{post.title}</h1>
          {post.description && <p className="mt-4 text-xl leading-relaxed text-muted-foreground">{post.description}</p>}

          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
            <span className="flex items-center gap-2 font-medium text-foreground">
              <Avatar className="size-8 border"><AvatarFallback className="bg-primary/10 text-xs text-primary">{initials(post.authorName)}</AvatarFallback></Avatar>
              {post.authorName}
            </span>
            <span className="inline-flex items-center gap-1"><CalendarIcon className="size-3.5" /><time dateTime={new Date(post.publishedAt).toISOString()}>{formatDate(post.publishedAt)}</time></span>
            <span className="inline-flex items-center gap-1"><ClockIcon className="size-3.5" />{post.readingMinutes} min read</span>
            <span className="inline-flex items-center gap-1"><EyeIcon className="size-3.5" />{compactNumber(post.views)} views</span>
            {isAuthenticated && !isDraft && <span className="ml-auto"><PostPresence roomId={post._id} /></span>}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {!isDraft && (
              <ListenPlayer postId={post._id} title={post.title} audioURL={post.audioURL} audioStatus={post.audioStatus} readingMinutes={post.readingMinutes} />
            )}
            <div className="ml-auto flex items-center gap-2">
              {!isDraft && <div className="lg:hidden"><VoteControl postId={post._id} score={post.score} orientation="horizontal" /></div>}
              <a href="#comments" className={buttonVariants({ variant: "outline", size: "icon", className: "rounded-full" })} aria-label="Jump to comments"><MessageSquareIcon /></a>
              <ShareButton title={post.title} />
            </div>
          </div>
        </motion.header>

        <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, delay: 0.1 }} className="relative mx-auto mt-10 aspect-[16/9] max-w-5xl overflow-hidden rounded-3xl border shadow-sm">
          <Image src={post.imageURL ?? FALLBACK_COVER} alt={post.imageAlt} fill priority sizes="(min-width: 1024px) 1024px, 100vw" className="object-cover" />
        </motion.div>

        <div className="mx-auto mt-12 grid max-w-6xl gap-10 lg:grid-cols-[4rem_minmax(0,1fr)_14rem]">
          <aside className="hidden lg:block">
            {!isDraft && <div className="sticky top-28"><VoteControl postId={post._id} score={post.score} /></div>}
          </aside>

          <div className="min-w-0">
            <SummaryCard summary={post.summary} status={post.summaryStatus} />
            <div
              className="prose prose-postly mx-auto max-w-[68ch]"
              // Sanitized on the server with an allow-list (lib/sanitize.ts).
              dangerouslySetInnerHTML={{ __html: html }}
            />
          </div>

          <aside className="hidden lg:block">
            <div className="sticky top-28"><TableOfContents items={toc} /></div>
          </aside>
        </div>
      </article>

      {!isDraft && (
        <div className="mx-auto max-w-6xl">
          <Separator />
          <RelatedPosts postId={post._id} />
          <Separator />
          <div className="mx-auto max-w-3xl py-12">
            <CommentSection postId={post._id} postAuthorId={post.authorId} count={post.commentCount} />
          </div>
          <AskLauncher postTitle={post.title} />
        </div>
      )}
    </>
  );
}

function SummaryCard({ summary, status }: { summary: string | null; status: string | null }) {
  if (!summary && status !== "pending") return null;
  return (
    <AnimatePresence mode="wait">
      <motion.aside
        key={summary ? "ready" : "pending"}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0 }}
        className="relative mx-auto mb-10 max-w-[65ch] overflow-hidden rounded-2xl border border-primary/20 bg-primary/[0.04] p-5"
        aria-label="TL;DR"
      >
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary"><SparklesIcon className="size-3.5" />TL;DR · AI summary</p>
        {summary ? (
          <p className="font-serif text-lg leading-relaxed">{summary}</p>
        ) : (
          <div className="space-y-2" aria-label="Summary is being generated">
            <div className="h-4 w-full animate-pulse rounded bg-primary/10" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-primary/10" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-primary/10" />
          </div>
        )}
      </motion.aside>
    </AnimatePresence>
  );
}
