import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const EMBEDDING_DIMENSIONS = 1536; // openai/text-embedding-3-small

export const postStatus = v.union(v.literal("draft"), v.literal("published"));
export const jobStatus = v.union(v.literal("pending"), v.literal("ready"), v.literal("failed"));

export default defineSchema({
  posts: defineTable({
    title: v.string(),
    // URL slug. Optional only so pre-slug documents still validate; the backfill
    // migration fills it and every new post gets one.
    slug: v.optional(v.string()),
    description: v.optional(v.string()),
    // Sanitized HTML from the rich text editor (older posts may hold plain text).
    content: v.string(),
    // Plain-text version of `content`, used for search, embeddings, TTS and excerpts.
    contentText: v.optional(v.string()),
    authorId: v.string(),
    authorName: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    imageAlt: v.optional(v.string()),

    status: v.optional(postStatus), // undefined = legacy published post
    publishedAt: v.optional(v.number()),
    updatedAt: v.optional(v.number()),
    tags: v.optional(v.array(v.string())),

    wordCount: v.optional(v.number()),
    readingMinutes: v.optional(v.number()),

    score: v.optional(v.number()),
    upvotes: v.optional(v.number()),
    downvotes: v.optional(v.number()),
    views: v.optional(v.number()),
    commentCount: v.optional(v.number()),

    // AI pipeline output (written by internal.ai.processPost).
    summary: v.optional(v.string()),
    summaryStatus: v.optional(jobStatus),
    relatedPostIds: v.optional(v.array(v.id("posts"))),
    // Version counter so a slow pipeline run can't overwrite a newer edit.
    contentVersion: v.optional(v.number()),

    // Text-to-speech (Deepgram), generated lazily on first play.
    audioStorageId: v.optional(v.id("_storage")),
    audioStatus: v.optional(v.union(v.literal("generating"), v.literal("ready"), v.literal("failed"))),
    audioVersion: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_status_publishedAt", ["status", "publishedAt"])
    .index("by_status_score", ["status", "score"])
    .index("by_author_status", ["authorId", "status"])
    .searchIndex("search_title", { searchField: "title", filterFields: ["status"] })
    .searchIndex("search_content", { searchField: "contentText", filterFields: ["status"] }),

  tags: defineTable({
    name: v.string(),
    postCount: v.number(),
  }).index("by_name", ["name"]).index("by_postCount", ["postCount"]),

  postTags: defineTable({
    postId: v.id("posts"),
    tagId: v.id("tags"),
  }).index("by_post", ["postId"]).index("by_tag", ["tagId"]),

  votes: defineTable({
    postId: v.id("posts"),
    userId: v.string(),
    value: v.union(v.literal(1), v.literal(-1)),
  }).index("by_post_user", ["postId", "userId"]).index("by_user", ["userId"]),

  // Chunks of published posts with their embeddings (RAG + semantic search).
  postChunks: defineTable({
    postId: v.id("posts"),
    index: v.number(),
    text: v.string(),
    embedding: v.array(v.float64()),
  })
    .index("by_post", ["postId"])
    .vectorIndex("by_embedding", {
      vectorField: "embedding",
      dimensions: EMBEDDING_DIMENSIONS,
      filterFields: ["postId"],
    }),

  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.string(),
    authorName: v.string(),
    content: v.string(),
  }).index("by_post_id", ["postId"]),

  // "Ask this blog" chat.
  chatThreads: defineTable({
    ownerKey: v.string(), // user id, or "anon:<random client id>"
    title: v.string(),
  }).index("by_owner", ["ownerKey"]),

  chatMessages: defineTable({
    threadId: v.id("chatThreads"),
    role: v.union(v.literal("user"), v.literal("assistant")),
    content: v.string(),
    status: v.union(v.literal("streaming"), v.literal("done"), v.literal("error")),
    citations: v.optional(
      v.array(v.object({ n: v.number(), postId: v.id("posts"), slug: v.string(), title: v.string() }))
    ),
  }).index("by_thread", ["threadId"]),

  // Streaming output of the editor's AI writing assistant.
  aiDrafts: defineTable({
    userId: v.string(),
    kind: v.string(),
    content: v.string(),
    status: v.union(v.literal("streaming"), v.literal("done"), v.literal("error")),
  }).index("by_user", ["userId"]),
});
