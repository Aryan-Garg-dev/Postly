"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import Link from "next/link";
import { PostForm } from "@/components/post-editor/post-form";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";

export function EditPostClient({ slug }: { slug: string }) {
  const post = useQuery(api.posts.getForEdit, { slug });
  if (post === undefined) {
    return (
      <div className="space-y-4 py-8">
        <Skeleton className="aspect-[16/7] w-full rounded-2xl" />
        <Skeleton className="h-12 w-2/3" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }
  if (post === null) {
    return (
      <div className="py-32 text-center">
        <h1 className="text-3xl font-semibold">Post not found</h1>
        <p className="mt-2 text-muted-foreground">It doesn&apos;t exist or you don&apos;t have permission to edit it.</p>
        <Link href="/drafts" className={buttonVariants({ className: "mt-6" })}>Go to my posts</Link>
      </div>
    );
  }
  // Key on id so switching posts remounts the form with fresh defaults.
  return <PostForm key={post._id} initial={{ ...post, imageStorageId: post.imageStorageId ?? null }} />;
}
