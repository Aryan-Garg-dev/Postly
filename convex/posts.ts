import { internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import { getAuthenticatedUser, getOptionalUser } from "./utils";
import { rateLimiter } from "./rateLimits";
import {
  countWords, excerpt, htmlToText, looksUnsafeHtml, normalizeTags, POST_LIMITS,
  readingMinutes, slugify, trendingScore,
} from "./lib/richText";

// ───────────────────────── helpers ─────────────────────────

const textOf = (post: Doc<"posts">) => post.contentText ?? htmlToText(post.content);
const isPublished = (post: Doc<"posts">) => post.status === undefined || post.status === "published";
const publishedAt = (post: Doc<"posts">) => post.publishedAt ?? post._creationTime;

async function imageUrl(ctx: QueryCtx, post: Doc<"posts">) {
  return post.imageStorageId ? await ctx.storage.getUrl(post.imageStorageId) : null;
}

/** Small projection used by feed cards, related posts and search results. */
export async function toCard(ctx: QueryCtx, post: Doc<"posts">) {
  return {
    _id: post._id,
    slug: post.slug ?? post._id,
    title: post.title,
    description: post.description ?? null,
    excerpt: excerpt(textOf(post), 220),
    summary: post.summary ?? null,
    summaryStatus: post.summaryStatus ?? null,
    imageURL: await imageUrl(ctx, post),
    imageAlt: post.imageAlt ?? post.title,
    tags: post.tags ?? [],
    authorName: post.authorName ?? "Anonymous",
    publishedAt: publishedAt(post),
    updatedAt: post.updatedAt ?? publishedAt(post),
    readingMinutes: post.readingMinutes ?? readingMinutes(countWords(textOf(post))),
    score: post.score ?? 0,
    commentCount: post.commentCount ?? 0,
    views: post.views ?? 0,
    status: post.status ?? "published",
  };
}
export type PostCard = Awaited<ReturnType<typeof toCard>>;

export async function uniqueSlug(ctx: MutationCtx, title: string, selfId?: Id<"posts">) {
  const base = slugify(title);
  let slug = base;
  for (let i = 0; i < 20; i++) {
    const clash = await ctx.db.query("posts").withIndex("by_slug", (q) => q.eq("slug", slug)).first();
    if (!clash || clash._id === selfId) return slug;
    slug = `${base}-${Math.random().toString(36).slice(2, 7)}`;
  }
  throw new ConvexError("Could not generate a unique URL for this title");
}

/** Keep `tags` + `postTags` join rows in sync. Join rows exist only for published posts. */
export async function syncTags(ctx: MutationCtx, postId: Id<"posts">, nextTags: string[], published: boolean) {
  const existing = await ctx.db.query("postTags").withIndex("by_post", (q) => q.eq("postId", postId)).collect();
  const wanted = published ? nextTags : [];
  const existingByTag = new Map<Id<"tags">, Id<"postTags">>();
  const existingNames = new Map<string, Id<"tags">>();
  for (const row of existing) {
    const tag = await ctx.db.get(row.tagId);
    existingByTag.set(row.tagId, row._id);
    if (tag) existingNames.set(tag.name, tag._id);
  }

  for (const [name, tagId] of existingNames) {
    if (wanted.includes(name)) continue;
    await ctx.db.delete(existingByTag.get(tagId)!);
    const tag = await ctx.db.get(tagId);
    if (tag) {
      if (tag.postCount <= 1) await ctx.db.delete(tagId);
      else await ctx.db.patch(tagId, { postCount: tag.postCount - 1 });
    }
  }
  for (const name of wanted) {
    if (existingNames.has(name)) continue;
    const tag = await ctx.db.query("tags").withIndex("by_name", (q) => q.eq("name", name)).unique();
    const tagId = tag ? tag._id : await ctx.db.insert("tags", { name, postCount: 0 });
    await ctx.db.patch(tagId, { postCount: (tag?.postCount ?? 0) + 1 });
    await ctx.db.insert("postTags", { postId, tagId });
  }
}

export async function deleteChunks(ctx: MutationCtx, postId: Id<"posts">) {
  const chunks = await ctx.db.query("postChunks").withIndex("by_post", (q) => q.eq("postId", postId)).collect();
  await Promise.all(chunks.map((c) => ctx.db.delete(c._id)));
}

async function getOwnedPost(ctx: MutationCtx | QueryCtx, postId: Id<"posts">, userId: string) {
  const post = await ctx.db.get(postId);
  // Same error for "missing" and "not yours", so ids of other people's drafts can't be probed.
  if (!post || post.authorId !== userId) throw new ConvexError("Post not found");
  return post;
}

// ───────────────────────── mutations ─────────────────────────

export const generateImageUploadURL = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await getAuthenticatedUser(ctx);
    await rateLimiter.limit(ctx, "upload", { key: user._id, throws: true });
    return await ctx.storage.generateUploadUrl();
  },
});

/** Resolve a freshly uploaded storage id to its public URL (for images inside the post body). */
export const getUploadedImageUrl = mutation({
  args: { storageId: v.id("_storage") },
  handler: async (ctx, { storageId }) => {
    await getAuthenticatedUser(ctx);
    const meta = await ctx.db.system.get(storageId);
    if (!meta || !meta.contentType?.startsWith("image/")) throw new ConvexError("Not an image");
    if (meta.size > 5 * 1024 * 1024) {
      await ctx.storage.delete(storageId);
      throw new ConvexError("Image must be 5 MB or smaller");
    }
    return await ctx.storage.getUrl(storageId);
  },
});

/**
 * Create or update a post. Called by the `savePostAction` server action with
 * already-sanitized HTML; validates everything again because mutations are public.
 */
export const savePost = mutation({
  args: {
    postId: v.optional(v.id("posts")),
    title: v.string(),
    description: v.optional(v.string()),
    content: v.string(),
    tags: v.array(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    imageAlt: v.optional(v.string()),
    publish: v.boolean(),
  },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    await rateLimiter.limit(ctx, "savePost", { key: user._id, throws: true });

    const title = args.title.trim();
    const description = args.description?.trim().slice(0, POST_LIMITS.descriptionMax) || undefined;
    const contentText = htmlToText(args.content);
    const tags = normalizeTags(args.tags);
    const imageAlt = args.imageAlt?.trim().slice(0, 200) || undefined;

    if (args.publish) {
      if (title.length < POST_LIMITS.titleMin || title.length > POST_LIMITS.titleMax) {
        throw new ConvexError(`Title must be ${POST_LIMITS.titleMin}-${POST_LIMITS.titleMax} characters`);
      }
      if (contentText.length < POST_LIMITS.contentTextMin) {
        throw new ConvexError(`Content must be at least ${POST_LIMITS.contentTextMin} characters`);
      }
    } else if (title.length > POST_LIMITS.titleMax) {
      throw new ConvexError(`Title must be at most ${POST_LIMITS.titleMax} characters`);
    }
    if (args.content.length > POST_LIMITS.contentHtmlMax) throw new ConvexError("Content is too long");
    if (looksUnsafeHtml(args.content)) throw new ConvexError("Content contains markup that isn't allowed");

    if (args.imageStorageId) {
      const meta = await ctx.db.system.get(args.imageStorageId);
      if (!meta || !meta.contentType?.startsWith("image/")) throw new ConvexError("Cover must be an image");
      if (meta.size > 4 * 1024 * 1024) throw new ConvexError("Cover image must be 4 MB or smaller");
    }

    const words = countWords(contentText);
    const now = Date.now();
    const common = {
      title: title || "Untitled draft",
      description,
      content: args.content,
      contentText,
      tags,
      imageStorageId: args.imageStorageId,
      imageAlt,
      wordCount: words,
      readingMinutes: readingMinutes(words),
      updatedAt: now,
      authorName: user.name,
    };

    if (!args.postId) {
      if (args.publish) await rateLimiter.limit(ctx, "publishPost", { key: user._id, throws: true });
      const slug = await uniqueSlug(ctx, common.title);
      const postId = await ctx.db.insert("posts", {
        ...common,
        slug,
        authorId: user._id,
        status: args.publish ? "published" : "draft",
        publishedAt: args.publish ? now : undefined,
        score: 0, upvotes: 0, downvotes: 0, views: 0, commentCount: 0,
        contentVersion: 1,
        summaryStatus: args.publish ? "pending" : undefined,
      });
      if (args.publish) {
        await syncTags(ctx, postId, tags, true);
        await ctx.scheduler.runAfter(0, internal.ai.processPost, { postId, version: 1 });
      }
      return { postId, slug, status: args.publish ? "published" : "draft" } as const;
    }

    const existing = await getOwnedPost(ctx, args.postId, user._id);
    const wasPublished = isPublished(existing);
    const contentChanged = existing.content !== args.content || existing.title !== common.title;
    const version = (existing.contentVersion ?? 1) + (contentChanged ? 1 : 0);
    if (args.publish && !wasPublished) await rateLimiter.limit(ctx, "publishPost", { key: user._id, throws: true });

    // Slug follows the title only while the post has never been published,
    // so shared links keep working after edits.
    const slug = !wasPublished && existing.title !== common.title
      ? await uniqueSlug(ctx, common.title, existing._id)
      : existing.slug ?? (await uniqueSlug(ctx, common.title, existing._id));

    if (existing.imageStorageId && existing.imageStorageId !== args.imageStorageId) {
      await ctx.storage.delete(existing.imageStorageId);
    }
    const audioStale = contentChanged && existing.audioStorageId;
    if (audioStale) await ctx.storage.delete(existing.audioStorageId!);

    const needsProcessing = args.publish && (contentChanged || !wasPublished || existing.summaryStatus !== "ready");
    await ctx.db.patch(existing._id, {
      ...common,
      slug,
      status: args.publish ? "published" : "draft",
      publishedAt: args.publish ? existing.publishedAt ?? now : existing.publishedAt,
      contentVersion: version,
      ...(audioStale ? { audioStorageId: undefined, audioStatus: undefined } : {}),
      ...(needsProcessing ? { summaryStatus: "pending" as const } : {}),
    });
    await syncTags(ctx, existing._id, tags, args.publish);
    if (!args.publish && wasPublished) await deleteChunks(ctx, existing._id);
    if (needsProcessing) {
      await ctx.scheduler.runAfter(0, internal.ai.processPost, { postId: existing._id, version });
    }
    return { postId: existing._id, slug, status: args.publish ? "published" : "draft" } as const;
  },
});

export const deletePost = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const user = await getAuthenticatedUser(ctx);
    const post = await getOwnedPost(ctx, postId, user._id);

    await syncTags(ctx, postId, [], false);
    await deleteChunks(ctx, postId);
    for (const table of ["comments", "votes"] as const) {
      const rows = table === "comments"
        ? await ctx.db.query("comments").withIndex("by_post_id", (q) => q.eq("postId", postId)).collect()
        : await ctx.db.query("votes").withIndex("by_post_user", (q) => q.eq("postId", postId)).collect();
      await Promise.all(rows.map((r) => ctx.db.delete(r._id)));
    }
    if (post.imageStorageId) await ctx.storage.delete(post.imageStorageId);
    if (post.audioStorageId) await ctx.storage.delete(post.audioStorageId);
    await ctx.db.delete(postId);
    return null;
  },
});

/** Count a view. The client dedupes per browser session. */
export const incrementViews = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const post = await ctx.db.get(postId);
    if (!post || !isPublished(post)) return null;
    await ctx.db.patch(postId, { views: (post.views ?? 0) + 1 });
    return null;
  },
});

// ───────────────────────── queries ─────────────────────────

const sortValidator = v.union(v.literal("latest"), v.literal("top"));

export const listPublished = query({
  args: { paginationOpts: paginationOptsValidator, sort: v.optional(sortValidator) },
  handler: async (ctx, { paginationOpts, sort }) => {
    const index = sort === "top" ? "by_status_score" : "by_status_publishedAt";
    const result = await ctx.db
      .query("posts")
      .withIndex(index, (q) => q.eq("status", "published"))
      .order("desc")
      .paginate(paginationOpts);
    return { ...result, page: await Promise.all(result.page.map((p) => toCard(ctx, p))) };
  },
});

/** Score decayed by age, over the 60 most recent posts. */
export const trending = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit }) => {
    const recent = await ctx.db
      .query("posts")
      .withIndex("by_status_publishedAt", (q) => q.eq("status", "published"))
      .order("desc")
      .take(60);
    // Date.now() in a query is frozen per execution, which is fine for a ranking.
    const now = Date.now();
    const ranked = recent
      .map((p) => ({ p, s: trendingScore(p.score ?? 0, publishedAt(p), now) + (p.views ?? 0) / 5000 }))
      .sort((a, b) => b.s - a.s)
      .slice(0, Math.min(limit ?? 12, 30));
    return await Promise.all(ranked.map(({ p }) => toCard(ctx, p)));
  },
});

export const listByTag = query({
  args: { tag: v.string(), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { tag, paginationOpts }) => {
    const tagDoc = await ctx.db.query("tags").withIndex("by_name", (q) => q.eq("name", tag)).unique();
    if (!tagDoc) return { page: [], isDone: true, continueCursor: "" };
    const rows = await ctx.db
      .query("postTags")
      .withIndex("by_tag", (q) => q.eq("tagId", tagDoc._id))
      .order("desc")
      .paginate(paginationOpts);
    const posts = await Promise.all(rows.page.map((r) => ctx.db.get(r.postId)));
    const page = await Promise.all(
      posts.filter((p): p is Doc<"posts"> => !!p && isPublished(p)).map((p) => toCard(ctx, p))
    );
    return { ...rows, page };
  },
});

/** Full post for the reader page. Drafts are visible only to their author. */
export const getBySlug = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const post = await ctx.db.query("posts").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
    if (!post) return null;
    if (!isPublished(post)) {
      const user = await getOptionalUser(ctx);
      if (!user || user._id !== post.authorId) return null;
    }
    const card = await toCard(ctx, post);
    return {
      ...card,
      content: post.content,
      contentText: textOf(post),
      authorId: post.authorId,
      upvotes: post.upvotes ?? 0,
      downvotes: post.downvotes ?? 0,
      wordCount: post.wordCount ?? countWords(textOf(post)),
      audioURL: post.audioStorageId ? await ctx.storage.getUrl(post.audioStorageId) : null,
      audioStatus: post.audioStatus ?? null,
    };
  },
});

/** Old `/blog/<id>` links → slug, for redirects. */
export const slugForLegacyId = query({
  args: { id: v.string() },
  handler: async (ctx, { id }) => {
    const postId = ctx.db.normalizeId("posts", id);
    if (!postId) return null;
    const post = await ctx.db.get(postId);
    return post && isPublished(post) && post.slug ? post.slug : null;
  },
});

export const getForEdit = query({
  args: { slug: v.string() },
  handler: async (ctx, { slug }) => {
    const user = await getOptionalUser(ctx);
    if (!user) return null;
    const post = await ctx.db.query("posts").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
    if (!post || post.authorId !== user._id) return null;
    return {
      _id: post._id,
      slug: post.slug ?? post._id,
      title: post.title,
      description: post.description ?? "",
      content: post.content,
      tags: post.tags ?? [],
      imageStorageId: post.imageStorageId ?? null,
      imageURL: await imageUrl(ctx, post),
      imageAlt: post.imageAlt ?? "",
      status: post.status ?? "published",
      updatedAt: post.updatedAt ?? post._creationTime,
    };
  },
});

export const myPosts = query({
  args: {},
  handler: async (ctx) => {
    const user = await getOptionalUser(ctx);
    if (!user) return null;
    const [drafts, published] = await Promise.all(
      (["draft", "published"] as const).map((status) =>
        ctx.db.query("posts").withIndex("by_author_status", (q) => q.eq("authorId", user._id).eq("status", status)).order("desc").take(100)
      )
    );
    return {
      drafts: await Promise.all(drafts.map((p) => toCard(ctx, p))),
      published: await Promise.all(published.map((p) => toCard(ctx, p))),
    };
  },
});

/** "You might also like": vector neighbours from the AI pipeline, falling back to shared tags. */
export const related = query({
  args: { postId: v.id("posts"), limit: v.optional(v.number()) },
  handler: async (ctx, { postId, limit = 3 }) => {
    const post = await ctx.db.get(postId);
    if (!post) return [];
    const out: Doc<"posts">[] = [];
    const seen = new Set<string>([postId]);
    for (const id of post.relatedPostIds ?? []) {
      const p = await ctx.db.get(id);
      if (p && isPublished(p) && !seen.has(p._id)) { out.push(p); seen.add(p._id); }
      if (out.length >= limit) break;
    }
    if (out.length < limit) {
      const rows = await ctx.db.query("postTags").withIndex("by_post", (q) => q.eq("postId", postId)).collect();
      for (const row of rows) {
        const siblings = await ctx.db.query("postTags").withIndex("by_tag", (q) => q.eq("tagId", row.tagId)).order("desc").take(10);
        for (const s of siblings) {
          if (seen.has(s.postId)) continue;
          const p = await ctx.db.get(s.postId);
          if (p && isPublished(p)) { out.push(p); seen.add(p._id); }
          if (out.length >= limit) break;
        }
        if (out.length >= limit) break;
      }
    }
    return await Promise.all(out.map((p) => toCard(ctx, p)));
  },
});

export const popularTags = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit }) => {
    const tags = await ctx.db.query("tags").withIndex("by_postCount").order("desc").take(Math.min(limit ?? 20, 50));
    return tags.map((t) => ({ name: t.name, count: t.postCount }));
  },
});

/** Prefix search for the tag picker. */
export const searchTags = query({
  args: { prefix: v.string() },
  handler: async (ctx, { prefix }) => {
    const p = prefix.toLowerCase().trim();
    if (!p) {
      const top = await ctx.db.query("tags").withIndex("by_postCount").order("desc").take(8);
      return top.map((t) => ({ name: t.name, count: t.postCount }));
    }
    const rows = await ctx.db
      .query("tags")
      .withIndex("by_name", (q) => q.gte("name", p).lt("name", p + "￿"))
      .take(8);
    return rows.map((t) => ({ name: t.name, count: t.postCount }));
  },
});

/** Everything the sitemap / RSS feed needs. */
export const sitemapEntries = query({
  args: {},
  handler: async (ctx) => {
    const posts = await ctx.db
      .query("posts")
      .withIndex("by_status_publishedAt", (q) => q.eq("status", "published"))
      .order("desc")
      .take(500);
    const tags = await ctx.db.query("tags").withIndex("by_postCount").order("desc").take(200);
    return {
      posts: posts.map((p) => ({
        slug: p.slug ?? p._id,
        title: p.title,
        description: p.description ?? p.summary ?? excerpt(textOf(p), 200),
        publishedAt: publishedAt(p),
        updatedAt: p.updatedAt ?? publishedAt(p),
        authorName: p.authorName ?? "Anonymous",
        tags: p.tags ?? [],
      })),
      tags: tags.map((t) => t.name),
    };
  },
});

// ───────────────────────── internal (used by actions) ─────────────────────────

export const getInternal = internalQuery({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => ctx.db.get(postId),
});

export const cardsByIds = internalQuery({
  args: { ids: v.array(v.id("posts")) },
  handler: async (ctx, { ids }) => {
    const docs = await Promise.all(ids.map((id) => ctx.db.get(id)));
    return await Promise.all(
      docs.filter((p): p is Doc<"posts"> => !!p && isPublished(p)).map((p) => toCard(ctx, p))
    );
  },
});

export const fullTextSearch = internalQuery({
  args: { query: v.string(), limit: v.number() },
  handler: async (ctx, { query: q, limit }) => {
    const [byTitle, byContent] = await Promise.all([
      ctx.db.query("posts").withSearchIndex("search_title", (s) => s.search("title", q).eq("status", "published")).take(limit),
      ctx.db.query("posts").withSearchIndex("search_content", (s) => s.search("contentText", q).eq("status", "published")).take(limit),
    ]);
    return { title: byTitle.map((p) => p._id), content: byContent.map((p) => p._id) };
  },
});

export const setAudio = internalMutation({
  args: {
    postId: v.id("posts"),
    version: v.number(),
    status: v.union(v.literal("generating"), v.literal("ready"), v.literal("failed")),
    storageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, { postId, version, status, storageId }) => {
    const post = await ctx.db.get(postId);
    if (!post) {
      if (storageId) await ctx.storage.delete(storageId);
      return false;
    }
    // A newer edit landed while we were synthesizing: discard this audio.
    if ((post.contentVersion ?? 1) !== version) {
      if (storageId) await ctx.storage.delete(storageId);
      return false;
    }
    if (storageId && post.audioStorageId && post.audioStorageId !== storageId) {
      await ctx.storage.delete(post.audioStorageId);
    }
    await ctx.db.patch(postId, { audioStatus: status, ...(storageId ? { audioStorageId: storageId, audioVersion: version } : {}) });
    return true;
  },
});
