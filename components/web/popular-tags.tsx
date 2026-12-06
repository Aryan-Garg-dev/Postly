"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import Link from "next/link";
import { motion } from "motion/react";
import { cn } from "@/lib/utils";

export function PopularTags({ className, active }: { className?: string; active?: string }) {
  const tags = useQuery(api.posts.popularTags, { limit: 16 });
  if (!tags?.length) return null;
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {tags.map((t, i) => (
        <motion.div key={t.name} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.025 }}>
          <Link
            href={`/tags/${encodeURIComponent(t.name)}`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:text-primary",
              active === t.name ? "border-primary bg-primary text-primary-foreground hover:text-primary-foreground" : "bg-card"
            )}
          >
            #{t.name}<span className="text-xs opacity-60">{t.count}</span>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}
