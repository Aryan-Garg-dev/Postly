import { internalMutation } from "./_generated/server";
import { v } from "convex/values";
import { authComponent } from "./auth";
import { countWords, htmlToText, readingMinutes, slugify } from "./lib/richText";

// One-off: fill `contentText` for posts created before rich text support.
// Run with: npx convex run migrations:backfillContentText
export const backfillContentText = internalMutation({
  args: {},
  handler: async (ctx) => {
    const posts = await ctx.db.query("posts").collect();
    let updated = 0;
    for (const post of posts) {
      if (post.contentText !== undefined) continue;
      await ctx.db.patch(post._id, { contentText: htmlToText(post.content) });
      updated++;
    }
    return { updated, total: posts.length };
  },
});

/**
 * v2: give legacy posts a slug, status, counters and reading time, and rebuild
 * comment counts. Idempotent. Run with: npx convex run migrations:backfillV2
 * Then `npx convex run ai:reprocessAll` once OPENROUTER_API_KEY is set.
 */
export const backfillV2 = internalMutation({
  args: { dryRun: v.optional(v.boolean()) },
  handler: async (ctx, { dryRun }) => {
    const posts = await ctx.db.query("posts").collect();
    const used = new Set(posts.map((p) => p.slug).filter(Boolean) as string[]);
    let updated = 0;
    for (const post of posts) {
      const text = post.contentText ?? htmlToText(post.content);
      let slug = post.slug;
      if (!slug) {
        const base = slugify(post.title);
        slug = base;
        for (let i = 2; used.has(slug); i++) slug = `${base}-${i}`;
        used.add(slug);
      }
      const comments = await ctx.db.query("comments").withIndex("by_post_id", (q) => q.eq("postId", post._id)).collect();
      const words = countWords(text);
      const author = post.authorName ? null : await authComponent.getAnyUserById(ctx, post.authorId);
      const patch = {
        slug,
        authorName: post.authorName ?? author?.name ?? "Anonymous",
        contentText: text,
        status: post.status ?? ("published" as const),
        publishedAt: post.publishedAt ?? post._creationTime,
        tags: post.tags ?? [],
        wordCount: words,
        readingMinutes: readingMinutes(words),
        score: post.score ?? 0,
        upvotes: post.upvotes ?? 0,
        downvotes: post.downvotes ?? 0,
        views: post.views ?? 0,
        commentCount: comments.length,
        contentVersion: post.contentVersion ?? 1,
      };
      if (!dryRun) await ctx.db.patch(post._id, patch);
      updated++;
    }
    return { updated };
  },
});
