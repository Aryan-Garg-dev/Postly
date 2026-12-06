import type { MetadataRoute } from "next";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { absoluteUrl } from "@/lib/site-config";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/blog"), changeFrequency: "hourly", priority: 0.9 },
    { url: absoluteUrl("/ask"), changeFrequency: "monthly", priority: 0.4 },
  ];
  try {
    const { posts, tags } = await fetchQuery(api.posts.sitemapEntries, {});
    return [
      ...base,
      ...posts.map((p) => ({ url: absoluteUrl(`/blog/${p.slug}`), lastModified: new Date(p.updatedAt), changeFrequency: "weekly" as const, priority: 0.8 })),
      ...tags.map((t) => ({ url: absoluteUrl(`/tags/${encodeURIComponent(t)}`), changeFrequency: "weekly" as const, priority: 0.5 })),
    ];
  } catch {
    // A sitemap failure shouldn't break the build.
    return base;
  }
}
