import { mutation, query } from "./_generated/server";
import { components } from "./_generated/api";
import { v } from "convex/values";
import { Presence } from "@convex-dev/presence";
import { getAuthenticatedUser } from "./utils";
import { authComponent } from "./auth";

export const presence = new Presence(components.presence);

export const heartbeat = mutation({
  args: {
    roomId: v.string(),
    userId: v.string(),
    sessionId: v.string(),
    interval: v.number(),
  },
  handler: async (ctx, { roomId, sessionId, interval }) => {
    // The presence hook sends a userId, but it can't be trusted: always use the
    // authenticated user's id so nobody can appear as someone else.
    const user = await getAuthenticatedUser(ctx);
    return await presence.heartbeat(ctx, roomId, user._id, sessionId, Math.max(5_000, Math.min(interval, 60_000)));
  },
});

export const list = query({
  args: { roomToken: v.string() },
  handler: async (ctx, { roomToken }) => {
    // Avoid adding per-user reads so all subscriptions can share same cache.
    const entries = await presence.list(ctx, roomToken);

    return await Promise.all(entries.map(async entry => {
      const user = await authComponent.getAnyUserById(ctx, entry.userId);
      if (!user) return entry;
      return { ...entry, name: user.name, image: user.image ?? undefined }
    }))
  },
});

export const disconnect = mutation({
  args: { sessionToken: v.string() },
  handler: async (ctx, { sessionToken }) => {
    // Can't check auth here because it's called over http from sendBeacon.
    return await presence.disconnect(ctx, sessionToken);
  },
});

// Returns null for anonymous visitors so public post pages still render.
export const getUserId = query({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    return user?._id ?? null;
  }
})