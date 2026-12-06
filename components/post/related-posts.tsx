"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { PostCard } from "@/components/web/post-card";
import { Reveal } from "@/components/motion/reveal";

export function RelatedPosts({ postId }: { postId: Id<"posts"> }) {
  const posts = useQuery(api.posts.related, { postId, limit: 3 });
  if (!posts?.length) return null;
  return (
    <section aria-labelledby="related-heading" className="py-12">
      <h2 id="related-heading" className="mb-6 text-2xl font-semibold">You might also like</h2>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((p, i) => <Reveal inView key={p._id} delay={i * 0.07}><PostCard post={p} /></Reveal>)}
      </div>
    </section>
  );
}
