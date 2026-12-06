// Content seeding for a fresh Postly instance. Internal only: run with `npx convex run`.
//
//   npx convex run seed:uploadUrls '{"count":10}'      -> upload covers + HTML bodies
//   npx convex run seed:wipeAllPosts                      -> removes every post (irreversible)
//   npx convex run seed:importManifest '{"manifest":"<storageId>"}'
//
// The manifest is a JSON file in storage listing posts whose HTML bodies (and covers)
// were uploaded beforehand, so large documents never travel through CLI arguments.

import { internalAction, internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import { components, internal } from "./_generated/api";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { countWords, htmlToText, looksUnsafeHtml, normalizeTags, readingMinutes } from "./lib/richText";
import { deleteChunks, syncTags, uniqueSlug } from "./posts";

export const BOT = { name: "Postly AI", email: "ai@postly.invalid" } as const;

export const uploadUrls = internalMutation({
  args: { count: v.number() },
  handler: async (ctx, { count }) => Promise.all(Array.from({ length: count }, () => ctx.storage.generateUploadUrl())),
});

/**
 * The Postly AI author: a real user record with no credential account,
 * so it can author posts but nobody can sign in as it.
 */
export const ensureBotUser = internalMutation({
  args: {},
  handler: async (ctx): Promise<string> => {
    const existing = await ctx.runQuery(components.betterAuth.adapter.findOne, {
      model: "user",
      where: [{ field: "email", value: BOT.email }],
    });
    if (existing) return existing._id as string;
    const now = Date.now();
    const created = await ctx.runMutation(components.betterAuth.adapter.create, {
      input: { model: "user", data: { name: BOT.name, email: BOT.email, emailVerified: true, createdAt: now, updatedAt: now } },
    });
    return created._id as string;
  },
});

async function deletePostCascade(ctx: MutationCtx, post: Doc<"posts">) {
  await syncTags(ctx, post._id, [], false);
  await deleteChunks(ctx, post._id);
  const comments = await ctx.db.query("comments").withIndex("by_post_id", (q) => q.eq("postId", post._id)).collect();
  const votes = await ctx.db.query("votes").withIndex("by_post_user", (q) => q.eq("postId", post._id)).collect();
  await Promise.all([...comments, ...votes].map((r) => ctx.db.delete(r._id)));
  if (post.imageStorageId) await ctx.storage.delete(post.imageStorageId);
  if (post.audioStorageId) await ctx.storage.delete(post.audioStorageId);
  await ctx.db.delete(post._id);
}

/** Delete every post by one author name (used to clean up test content). */
export const deletePostsByAuthorName = internalMutation({
  args: { authorName: v.string() },
  handler: async (ctx, { authorName }) => {
    const posts = (await ctx.db.query("posts").collect()).filter((p) => p.authorName === authorName);
    for (const post of posts) await deletePostCascade(ctx, post);
    return posts.map((p) => p.title);
  },
});

export const urlsFor = internalQuery({
  args: { ids: v.array(v.id("_storage")) },
  handler: async (ctx, { ids }) => Promise.all(ids.map((id) => ctx.storage.getUrl(id))),
});

/** Replace a post's body (and optionally description/tags), then re-run the AI pipeline. */
export const replacePostContent = internalMutation({
  args: { slug: v.string(), content: v.string(), description: v.optional(v.string()), tags: v.optional(v.array(v.string())) },
  handler: async (ctx, a) => {
    const post = await ctx.db.query("posts").withIndex("by_slug", (q) => q.eq("slug", a.slug)).unique();
    if (!post) throw new Error("Post not found");
    if (looksUnsafeHtml(a.content)) throw new Error("Unsafe markup");
    const contentText = htmlToText(a.content);
    const words = countWords(contentText);
    const version = (post.contentVersion ?? 1) + 1;
    if (post.audioStorageId) await ctx.storage.delete(post.audioStorageId);
    const tags = a.tags ? normalizeTags(a.tags) : post.tags ?? [];
    await ctx.db.patch(post._id, {
      content: a.content, contentText, wordCount: words, readingMinutes: readingMinutes(words),
      description: a.description ?? post.description, tags, updatedAt: Date.now(),
      contentVersion: version, summaryStatus: "pending", audioStorageId: undefined, audioStatus: undefined,
    });
    if (a.tags) await syncTags(ctx, post._id, tags, true);
    await ctx.scheduler.runAfter(0, internal.ai.processPost, { postId: post._id, version });
    return { words, minutes: readingMinutes(words) };
  },
});

/** Delete every post and everything hanging off it (tags, chunks, comments, votes, files, chats). */
export const wipeAllPosts = internalMutation({
  args: {},
  handler: async (ctx) => {
    const posts = await ctx.db.query("posts").collect();
    for (const post of posts) await deletePostCascade(ctx, post);
    // Chat answers cite posts that no longer exist.
    const messages = await ctx.db.query("chatMessages").collect();
    const threads = await ctx.db.query("chatThreads").collect();
    await Promise.all([...messages, ...threads].map((r) => ctx.db.delete(r._id)));
    return { posts: posts.length, threads: threads.length };
  },
});

export const insertPost = internalMutation({
  args: {
    authorId: v.string(),
    authorName: v.string(),
    title: v.string(),
    description: v.string(),
    content: v.string(),
    tags: v.array(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    imageAlt: v.optional(v.string()),
    publishedAt: v.number(),
    score: v.optional(v.number()),
  },
  handler: async (ctx, a) => {
    if (looksUnsafeHtml(a.content)) throw new Error(`Unsafe markup in "${a.title}"`);
    const contentText = htmlToText(a.content);
    const words = countWords(contentText);
    const tags = normalizeTags(a.tags);
    const slug = await uniqueSlug(ctx, a.title);
    const score = a.score ?? 0;
    const postId = await ctx.db.insert("posts", {
      title: a.title, slug, description: a.description, content: a.content, contentText,
      authorId: a.authorId, authorName: a.authorName,
      imageStorageId: a.imageStorageId, imageAlt: a.imageAlt,
      status: "published", publishedAt: a.publishedAt, updatedAt: a.publishedAt,
      tags, wordCount: words, readingMinutes: readingMinutes(words),
      score, upvotes: Math.max(score, 0), downvotes: 0, views: 0, commentCount: 0,
      contentVersion: 1, summaryStatus: "pending",
    });
    await syncTags(ctx, postId, tags, true);
    return { postId, slug };
  },
});

type ManifestPost = {
  author: "bot" | { id: string; name: string };
  title: string;
  description: string;
  html: Id<"_storage">;
  tags: string[];
  cover?: Id<"_storage">;
  coverAlt?: string;
  daysAgo: number;
  score?: number;
};

export const importManifest = internalAction({
  args: { manifest: v.id("_storage") },
  handler: async (ctx, { manifest }): Promise<{ slug: string; title: string }[]> => {
    const blob = await ctx.storage.get(manifest);
    if (!blob) throw new Error("Manifest not found");
    const posts = JSON.parse(await blob.text()) as ManifestPost[];
    const botId: string = await ctx.runMutation(internal.seed.ensureBotUser, {});

    const created: { slug: string; title: string; postId: Id<"posts"> }[] = [];
    for (const p of posts) {
      const html = await ctx.storage.get(p.html);
      if (!html) throw new Error(`Body missing for "${p.title}"`);
      const author = p.author === "bot" ? { id: botId, name: BOT.name } : p.author;
      const { postId, slug } = await ctx.runMutation(internal.seed.insertPost, {
        authorId: author.id,
        authorName: author.name,
        title: p.title,
        description: p.description,
        content: await html.text(),
        tags: p.tags,
        imageStorageId: p.cover,
        imageAlt: p.coverAlt,
        publishedAt: Date.now() - p.daysAgo * 86_400_000,
        score: p.score,
      });
      await ctx.storage.delete(p.html);
      created.push({ slug, title: p.title, postId });
    }
    await ctx.storage.delete(manifest);

    // Summaries, embeddings, then related posts (once every post has embeddings).
    for (const [i, c] of created.entries()) {
      await ctx.scheduler.runAfter(i * 1500, internal.ai.processPost, { postId: c.postId, version: 1 });
    }
    await ctx.scheduler.runAfter(created.length * 1500 + 30_000, internal.ai.reprocessAll, {});
    return created.map(({ slug, title }) => ({ slug, title }));
  },
});

/** Re-derive a post's slug from its title (seed fix-ups only; changes the URL). */
export const reslug = internalMutation({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const post = await ctx.db.query("posts").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
    if (!post) throw new Error("Not found");
    const next = await uniqueSlug(ctx, post.title, post._id);
    await ctx.db.patch(post._id, { slug: next });
    return next;
  },
});

/** Dev helper: mark a local *.example.test account as verified (test accounts can't receive email). */
export const verifyTestAccount = internalMutation({
  args: { email: v.string() },
  handler: async (ctx, { email }) => {
    if (!email.endsWith("@example.test")) throw new Error("Only @example.test accounts");
    await ctx.runMutation(components.betterAuth.adapter.updateOne, {
      input: { model: "user", where: [{ field: "email", value: email }], update: { emailVerified: true } },
    });
    return null;
  },
});

/** Same as replacePostContent, but the HTML comes from an uploaded file (too large for CLI args). */
export const replacePostFromStorage = internalAction({
  args: { slug: v.string(), html: v.id("_storage"), description: v.optional(v.string()), tags: v.optional(v.array(v.string())) },
  handler: async (ctx, { html, ...rest }): Promise<{ words: number; minutes: number }> => {
    const blob = await ctx.storage.get(html);
    if (!blob) throw new Error("HTML file not found");
    const result = await ctx.runMutation(internal.seed.replacePostContent, { ...rest, content: await blob.text() });
    await ctx.storage.delete(html);
    return result;
  },
});
