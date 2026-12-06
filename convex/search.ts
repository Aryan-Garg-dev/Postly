import { action, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";
import { Id } from "./_generated/dataModel";
import { aiConfigured, embed } from "./lib/openrouter";
import { excerpt, reciprocalRankFusion } from "./lib/richText";
import { rateLimiter } from "./rateLimits";
import type { PostCard } from "./posts";

// Cosine similarity below this is treated as "not related" for semantic hits.
const MIN_VECTOR_SCORE = 0.3;

export type SearchHit = PostCard & {
  match: { title: boolean; text: boolean; meaning: boolean };
  snippet: string | null;
};

/**
 * Hybrid search: full-text (title + body) and vector search over post chunks,
 * merged with reciprocal-rank fusion. Falls back to full-text only when AI isn't
 * configured or the embedding call fails.
 */
export const hybrid = action({
  args: { query: v.string(), clientId: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, args): Promise<{ hits: SearchHit[]; semantic: boolean }> => {
    const query = args.query.trim().slice(0, 200);
    if (query.length < 2) return { hits: [], semantic: false };
    const limit = Math.min(args.limit ?? 8, 20);

    const identity = await ctx.auth.getUserIdentity();
    const key = identity?.subject ?? `anon:${args.clientId.slice(0, 64)}`;
    const { ok } = await rateLimiter.limit(ctx, "search", { key });
    if (!ok) return { hits: [], semantic: false };

    const fullText = await ctx.runQuery(internal.posts.fullTextSearch, { query, limit: limit * 2 });

    let vectorIds: Id<"posts">[] = [];
    const snippets = new Map<string, string>();
    let semantic = false;
    if (aiConfigured()) {
      try {
        const [vector] = await embed([query]);
        const results = await ctx.vectorSearch("postChunks", "by_embedding", { vector, limit: 40 });
        const good = results.filter((r) => r._score >= MIN_VECTOR_SCORE);
        const chunks = await ctx.runQuery(internal.search.chunksByIds, { ids: good.map((r) => r._id) });
        // Results are ordered by score; keep each post's best chunk.
        for (const chunk of chunks) {
          if (snippets.has(chunk.postId)) continue;
          snippets.set(chunk.postId, excerpt(chunk.text, 180));
          vectorIds.push(chunk.postId);
        }
        semantic = true;
      } catch (error) {
        console.error("semantic search failed, using full-text only", error);
        vectorIds = [];
      }
    }

    const ranked = reciprocalRankFusion<Id<"posts">>([fullText.title, vectorIds, fullText.content]).slice(0, limit);
    const cards = await ctx.runQuery(internal.posts.cardsByIds, { ids: ranked });
    const byId = new Map(cards.map((c) => [c._id, c]));
    const titleSet = new Set(fullText.title);
    const contentSet = new Set(fullText.content);
    const vectorSet = new Set(vectorIds);

    const hits: SearchHit[] = [];
    for (const id of ranked) {
      const card = byId.get(id);
      if (!card) continue;
      hits.push({
        ...card,
        match: { title: titleSet.has(id), text: contentSet.has(id), meaning: vectorSet.has(id) },
        snippet: snippets.get(id) ?? null,
      });
    }
    return { hits, semantic };
  },
});

export const chunksByIds = internalQuery({
  args: { ids: v.array(v.id("postChunks")) },
  handler: async (ctx, { ids }) => {
    const docs = await Promise.all(ids.map((id) => ctx.db.get(id)));
    return docs.filter((d) => d !== null).map((d) => ({ _id: d._id, postId: d.postId, text: d.text, index: d.index }));
  },
});
