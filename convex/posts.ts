import { mutation, query } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { authComponent } from "./auth";
import { getAuthenticatedUser } from "./utils";
import { Doc, Id } from "./_generated/dataModel";

export const createPost = mutation({
  args: { title: v.string(), content: v.string(), imageId: v.id("_storage") },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    const blogArticle = await ctx.db.insert("posts", {
      title: args.title,
      content: args.content,
      authorId: user._id,
      imageStorageId: args.imageId
    });
    return blogArticle;
  },
});

export const getPosts = query({
  args: {},
  handler: async (ctx, args) => {
    const posts = await ctx.db
      .query("posts")
      .order("desc")
      .collect();

    return await Promise.all(
      posts.map(async (post) => {
        const resolvedImageURL = post.imageStorageId && await ctx.storage.getUrl(post.imageStorageId);

        return {
          ...post,
          imageURL: resolvedImageURL ?? null
        }
      })
    );
  }
})

export const generateImageUploadURL = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await getAuthenticatedUser(ctx);
    return await ctx.storage.generateUploadUrl();
  }
})

export const getPostById = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    const post = await ctx.db.get(args.postId);

    if (!post) return null;

    const resolvedImageURL = !!(post?.imageStorageId)
      ? await ctx.storage.getUrl(post.imageStorageId)
      : null;

    return { ...post, imageURL: resolvedImageURL };
  }
})

interface ISearchResult {
  _id: Id<"posts">,
  title: string,
  content: string
}

export const searchPost = query({
  args: { query: v.string(), limit: v.number() },
  handler: async (ctx, args) => {
    const limit = args.limit;
    const result: Array<ISearchResult> = [];
    const seen = new Set();

    const pushDocs = (docs: Array<Doc<"posts">>) => {
      for (const doc of docs) {
        if (seen.has(doc._id)) continue;
        seen.add(doc._id);
        result.push({
          _id: doc._id,
          title: doc.title,
          content: doc.content
        });
        if (result.length >= limit) break;
      }
    }

    const titleMatches = await ctx.db
      .query("posts")
      .withSearchIndex("search_title", (q) => q.search("title", args.query))
      .take(limit);

    pushDocs(titleMatches);

    if (result.length < limit) {
      const contentMatches = await ctx.db
        .query("posts")
        .withSearchIndex("search_content", q => q.search("content", args.query))
        .take(limit);

      pushDocs(contentMatches);
    }

    return result;
  }
})