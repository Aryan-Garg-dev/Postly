import Image from "next/image";
import Link from "next/link";
import { ArrowBigUpIcon, ClockIcon, MessageSquareIcon, SparklesIcon } from "lucide-react";
import type { PostCard as PostCardData } from "@/convex/posts";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

export const FALLBACK_COVER =
  "https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=1170&auto=format&fit=crop";

export function TagChip({ tag, className }: { tag: string; className?: string }) {
  return (
    <Link
      href={`/tags/${encodeURIComponent(tag)}`}
      className={cn("relative z-10 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground transition-colors hover:bg-primary hover:text-primary-foreground", className)}
    >
      #{tag}
    </Link>
  );
}

/** Feed card. The whole card is clickable via a stretched link; tags stay independently clickable. */
export function PostCard({ post, priority, variant = "grid" }: { post: PostCardData; priority?: boolean; variant?: "grid" | "row" }) {
  const blurb = post.summary ?? post.description ?? post.excerpt;
  return (
    <article
      className={cn(
        "group relative flex h-full overflow-hidden rounded-2xl border bg-card shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-primary/5 focus-within:ring-2 focus-within:ring-ring",
        variant === "grid" ? "flex-col" : "flex-col sm:flex-row"
      )}
    >
      <div className={cn("relative overflow-hidden bg-muted", variant === "grid" ? "aspect-[16/9]" : "aspect-[16/9] sm:aspect-auto sm:w-64 sm:shrink-0")}>
        <Image
          src={post.imageURL ?? FALLBACK_COVER}
          alt={post.imageAlt}
          fill
          priority={priority}
          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground/80">{post.authorName}</span>
          <span aria-hidden>·</span>
          <time dateTime={new Date(post.publishedAt).toISOString()}>{formatDate(post.publishedAt)}</time>
          <span aria-hidden>·</span>
          <span className="inline-flex items-center gap-1"><ClockIcon className="size-3" />{post.readingMinutes} min</span>
        </div>
        <h3 className="font-serif text-xl font-semibold leading-snug tracking-tight">
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 group-hover:text-primary transition-colors">
            {post.title}
          </Link>
        </h3>
        {post.summaryStatus === "pending" && !post.summary ? (
          <div className="space-y-1.5" aria-label="Summary is being generated">
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-4/5 animate-pulse rounded bg-muted" />
          </div>
        ) : (
          <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {post.summary && <SparklesIcon className="mr-1 inline size-3.5 -translate-y-px text-primary" aria-label="AI summary" />}
            {blurb}
          </p>
        )}
        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <div className="flex flex-wrap gap-1.5">
            {post.tags.slice(0, 3).map((t) => <TagChip key={t} tag={t} />)}
          </div>
          <div className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-0.5" title="Score"><ArrowBigUpIcon className="size-4" />{post.score}</span>
            <span className="inline-flex items-center gap-1" title="Comments"><MessageSquareIcon className="size-3.5" />{post.commentCount}</span>
          </div>
        </div>
      </div>
    </article>
  );
}

export function PostCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="aspect-[16/9] animate-pulse bg-muted" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        <div className="h-5 w-5/6 animate-pulse rounded bg-muted" />
        <div className="h-3 w-full animate-pulse rounded bg-muted" />
        <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
