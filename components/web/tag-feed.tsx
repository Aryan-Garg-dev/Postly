"use client";

import { usePaginatedQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { PostCard, PostCardSkeleton } from "./post-card";
import { Stagger, StaggerItem } from "@/components/motion/reveal";
import { Button } from "@/components/ui/button";

export function TagFeed({ tag }: { tag: string }) {
  const { results, status, loadMore } = usePaginatedQuery(api.posts.listByTag, { tag }, { initialNumItems: 12 });
  if (status === "LoadingFirstPage") {
    return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <PostCardSkeleton key={i} />)}</div>;
  }
  if (!results.length) return <p className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground">No posts with this tag yet.</p>;
  return (
    <>
      <Stagger className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((p) => <StaggerItem key={p._id}><PostCard post={p} /></StaggerItem>)}
      </Stagger>
      {status === "CanLoadMore" && <div className="mt-8 text-center"><Button variant="outline" onClick={() => loadMore(12)}>Load more</Button></div>}
    </>
  );
}
