import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query } from "./_generated/server";
import { getAuthenticatedUser } from "./utils";
import { rateLimiter } from "./rateLimits";

export const COMMENT_MAX = 2000;

export const getCommentsByPostId = query({
  args: { postId: v.id("posts"), paginationOpts: paginationOptsValidator },
  handler: async (ctx, { postId, paginationOpts }) => {
    return await ctx.db
      .query("comments")
      .withIndex("by_post_id", (q) => q.eq("postId", postId))
      .order("desc")
      .paginate(paginationOpts);
  },
});

export const createComment = mutation({
  args: { postId: v.id("posts"), content: v.string() },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    await rateLimiter.limit(ctx, "comment", { key: user._id, throws: true });
    const content = args.content.trim();
    if (content.length < 2 || content.length > COMMENT_MAX) {
      throw new ConvexError(`Comment must be 2-${COMMENT_MAX} characters`);
    }
    const post = await ctx.db.get(args.postId);
    if (!post || (post.status !== undefined && post.status !== "published")) throw new ConvexError("Post not found");
    const id = await ctx.db.insert("comments", {
      postId: args.postId,
      content,
      authorId: user._id,
      authorName: user.name,
    });
    await ctx.db.patch(post._id, { commentCount: (post.commentCount ?? 0) + 1 });
    return id;
  },
});

export const deleteComment = mutation({
  args: { commentId: v.id("comments") },
  handler: async (ctx, { commentId }) => {
    const user = await getAuthenticatedUser(ctx);
    const comment = await ctx.db.get(commentId);
    if (!comment) return null;
    const post = await ctx.db.get(comment.postId);
    // Comment authors and the post's author may delete.
    if (comment.authorId !== user._id && post?.authorId !== user._id) throw new ConvexError("Not allowed");
    await ctx.db.delete(commentId);
    if (post) await ctx.db.patch(post._id, { commentCount: Math.max(0, (post.commentCount ?? 1) - 1) });
    return null;
  },
});
