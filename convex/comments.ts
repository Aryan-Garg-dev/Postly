import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getAuthenticatedUser } from "./utils";

export const getCommentsByPostId = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query('comments')
      .withIndex("by_post_id", q => q.eq("postId", args.postId))
      .order("desc")
      .collect();
  }
});

export const createComment = mutation({
  args: { postId: v.id("posts"), content: v.string() },
  handler: async (ctx, args) => {
    const user = await getAuthenticatedUser(ctx);
    return ctx.db.insert('comments', {
      postId: args.postId,
      content: args.content,
      authorId: user._id,
      authorName: user.name
    })
  }
})

