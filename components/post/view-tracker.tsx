"use client";

import { useEffect } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

const KEY = "postly-viewed";

/** Count one view per post per browser session, after the reader has stayed 5 seconds. */
export function ViewTracker({ postId }: { postId: Id<"posts"> }) {
  const increment = useMutation(api.posts.incrementViews);
  useEffect(() => {
    let seen: string[] = [];
    try { seen = JSON.parse(sessionStorage.getItem(KEY) ?? "[]"); } catch { /* ignore */ }
    if (seen.includes(postId)) return;
    const t = setTimeout(() => {
      increment({ postId }).then(() => {
        try { sessionStorage.setItem(KEY, JSON.stringify([...seen, postId].slice(-200))); } catch { /* ignore */ }
      }).catch(() => {});
    }, 5000);
    return () => clearTimeout(t);
  }, [postId, increment]);
  return null;
}
