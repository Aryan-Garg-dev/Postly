import { ConvexError } from "convex/values";
import { MutationCtx, QueryCtx } from "./_generated/server";
import { authComponent } from "./auth";

export const getAuthenticatedUser = async (ctx: QueryCtx | MutationCtx) => {
  const user = await authComponent.safeGetAuthUser(ctx);
  if (!user) throw new ConvexError("Not authenticated");
  return user;
};

export const getOptionalUser = async (ctx: QueryCtx | MutationCtx) => {
  return (await authComponent.safeGetAuthUser(ctx)) ?? null;
};
