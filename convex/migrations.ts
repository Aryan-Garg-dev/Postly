import { internalMutation, internalQuery } from "./_generated/server";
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

// Moving content between deployments (scripts/migrate-storage-urls.mjs): snapshot imports keep
// storage IDs, but file URLs include the deployment host, so image links inside post HTML still
// point at the old deployment (and the sanitizer drops images from other hosts).

/** Every stored file with its URL on this deployment. */
export const storageFiles = internalQuery({
  args: {},
  handler: async (ctx) => {
    const files = await ctx.db.system.query("_storage").collect();
    return Promise.all(files.map(async (f) => ({ id: f._id, url: (await ctx.storage.getUrl(f._id)) ?? "" })));
  },
});

/** Replace another deployment's file URLs in post content with this deployment's URLs for the same files. */
export const rewriteStorageUrls = internalMutation({
  args: { files: v.array(v.object({ id: v.id("_storage"), url: v.string() })) },
  handler: async (ctx, { files }) => {
    const replacements = new Map<string, string>();
    let missing = 0;
    for (const f of files) {
      if (!f.url) continue;
      const url = (await ctx.db.system.get(f.id)) ? await ctx.storage.getUrl(f.id) : null;
      if (!url) missing++;
      else if (url !== f.url) replacements.set(f.url, url);
    }

    let postsUpdated = 0;
    for (const post of await ctx.db.query("posts").collect()) {
      let content = post.content;
      for (const [from, to] of replacements) content = content.split(from).join(to);
      if (content !== post.content) {
        await ctx.db.patch(post._id, { content });
        postsUpdated++;
      }
    }
    return { files: files.length, rewritten: replacements.size, missingHere: missing, postsUpdated };
  },
});
