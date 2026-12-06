import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { components } from "./_generated/api";
import { DataModel } from "./_generated/dataModel";
import { query, type ActionCtx } from "./_generated/server";
import { betterAuth } from "better-auth/minimal";
import authConfig from "./auth.config";
import { sendExistingAccountEmail, sendResetPasswordEmail, sendVerificationEmail } from "./emails";

const siteUrl = process.env.SITE_URL!;

export const authComponent = createClient<DataModel>(components.betterAuth);

// Email callbacks only run inside Better Auth's HTTP routes, where ctx is an action ctx.
const asAction = (ctx: GenericCtx<DataModel>) => ctx as ActionCtx;

export const createAuth = (ctx: GenericCtx<DataModel>) => {
  const googleConfigured = !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;

  return betterAuth({
    baseURL: siteUrl,
    trustedOrigins: [siteUrl],
    database: authComponent.adapter(ctx),

    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      // With verification required, sign-up returns the same response whether or
      // not the email is already registered, so it can't be used to probe accounts.
      requireEmailVerification: true,
      onExistingUserSignUp: async ({ user }) => {
        await sendExistingAccountEmail(asAction(ctx), user.email, `${siteUrl}/auth/login`);
      },
      sendResetPassword: async ({ user, url }) => {
        await sendResetPasswordEmail(asAction(ctx), user.email, url);
      },
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
    },

    emailVerification: {
      sendOnSignUp: true,
      // An unverified user who signs in with the right password gets a fresh link.
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: async ({ user, url }) => {
        await sendVerificationEmail(asAction(ctx), user.email, url);
      },
    },

    socialProviders: googleConfigured
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            prompt: "select_account",
          },
        }
      : undefined,

    account: {
      // Google verifies email ownership, so a Google sign-in may attach to an
      // existing email/password account with the same address.
      accountLinking: { enabled: true, trustedProviders: ["google"] },
    },

    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60 * 10, max: 5 },
        "/request-password-reset": { window: 60 * 10, max: 3 },
        "/send-verification-email": { window: 60 * 10, max: 3 },
      },
    },

    plugins: [convex({ authConfig })],
  });
};

/** Public projection of the current user (null when signed out). */
export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return null;
    return { _id: user._id, name: user.name, email: user.email, image: user.image ?? null };
  },
});
