import { mutation, query } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { getAuthenticatedUser, getOptionalUser } from "./utils";
import { rateLimiter } from "./rateLimits";

/** The current user's vote on a post: 1, -1 or 0. Kept separate from the post query so that stays cacheable. */
export const myVote = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const user = await getOptionalUser(ctx);
    if (!user) return 0;
    const vote = await ctx.db.query("votes").withIndex("by_post_user", (q) => q.eq("postId", postId).eq("userId", user._id)).unique();
    return vote?.value ?? 0;
  },
});

/**
 * Set the user's vote. `value` 0 clears it. Voting the same way twice is a no-op,
 * so the client can send the desired end state (toggle logic lives in the UI).
 */
export const vote = mutation({
  args: { postId: v.id("posts"), value: v.union(v.literal(1), v.literal(-1), v.literal(0)) },
  handler: async (ctx, { postId, value }) => {
    const user = await getAuthenticatedUser(ctx);
    await rateLimiter.limit(ctx, "vote", { key: user._id, throws: true });
    const post = await ctx.db.get(postId);
    if (!post || (post.status !== undefined && post.status !== "published")) throw new ConvexError("Post not found");

    const existing = await ctx.db.query("votes").withIndex("by_post_user", (q) => q.eq("postId", postId).eq("userId", user._id)).unique();
    const before = existing?.value ?? 0;
    if (before === value) return { score: post.score ?? 0, value };

    if (existing && value === 0) await ctx.db.delete(existing._id);
    else if (existing) await ctx.db.patch(existing._id, { value: value as 1 | -1 });
    else await ctx.db.insert("votes", { postId, userId: user._id, value: value as 1 | -1 });

    const upvotes = (post.upvotes ?? 0) + (value === 1 ? 1 : 0) - (before === 1 ? 1 : 0);
    const downvotes = (post.downvotes ?? 0) + (value === -1 ? 1 : 0) - (before === -1 ? 1 : 0);
    const score = upvotes - downvotes;
    await ctx.db.patch(postId, { upvotes, downvotes, score });
    return { score, value };
  },
});
