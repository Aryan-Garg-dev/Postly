"use client";

import { usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { PostCard as PostCardData } from "@/convex/posts";
import { PostCard, PostCardSkeleton } from "./post-card";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { FlameIcon, ClockIcon, TrophyIcon, Loader2Icon } from "lucide-react";
import { cn } from "@/lib/utils";

type Sort = "latest" | "top" | "trending";
const TABS: { id: Sort; label: string; icon: typeof ClockIcon }[] = [
  { id: "latest", label: "Latest", icon: ClockIcon },
  { id: "trending", label: "Trending", icon: FlameIcon },
  { id: "top", label: "Top", icon: TrophyIcon },
];

export function Feed({ initial }: { initial?: PostCardData[] }) {
  const [sort, setSort] = useState<Sort>("latest");
  return (
    <div>
      <div role="tablist" aria-label="Sort posts" className="mb-8 inline-flex rounded-xl border bg-card p-1 shadow-xs">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            aria-selected={sort === id}
            onClick={() => setSort(id)}
            className={cn("relative flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-sm font-medium transition-colors", sort === id ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
          >
            {sort === id && <motion.span layoutId="feed-tab" className="absolute inset-0 rounded-lg bg-primary" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
            <Icon className="relative size-3.5" />
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>
      {sort === "trending" ? <TrendingGrid /> : <PaginatedGrid key={sort} sort={sort} initial={sort === "latest" ? initial : undefined} />}
    </div>
  );
}

function Grid({ posts }: { posts: PostCardData[] }) {
  return (
    <Stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p, i) => (
        <StaggerItem key={p._id}><PostCard post={p} priority={i < 3} /></StaggerItem>
      ))}
    </Stagger>
  );
}

function SkeletonGrid({ n = 6 }: { n?: number }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: n }).map((_, i) => <PostCardSkeleton key={i} />)}
    </div>
  );
}

function Empty() {
  return <p className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground">No posts yet. Be the first to write one!</p>;
}

function PaginatedGrid({ sort, initial }: { sort: "latest" | "top"; initial?: PostCardData[] }) {
  const { results, status, loadMore } = usePaginatedQuery(api.posts.listPublished, { sort }, { initialNumItems: 9 });
  const sentinel = useRef<HTMLDivElement>(null);

  // Infinite scroll: load the next page when the sentinel nears the viewport.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || status !== "CanLoadMore") return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && loadMore(9), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [status, loadMore]);

  if (status === "LoadingFirstPage") return initial?.length ? <Grid posts={initial} /> : <SkeletonGrid />;
  if (results.length === 0) return <Empty />;
  return (
    <>
      <Grid posts={results} />
      <div ref={sentinel} className="flex justify-center py-10 text-sm text-muted-foreground">
        {status === "LoadingMore" && <><Loader2Icon className="mr-2 size-4 animate-spin" />Loading more…</>}
        {status === "Exhausted" && results.length > 9 && "You've reached the end ✦"}
      </div>
    </>
  );
}

function TrendingGrid() {
  const posts = useQuery(api.posts.trending, { limit: 12 });
  if (!posts) return <SkeletonGrid />;
  if (!posts.length) return <Empty />;
  return <Grid posts={posts} />;
}
