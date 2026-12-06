import { convexBetterAuthNextJs } from "@convex-dev/better-auth/nextjs";

// Read NEXT_PUBLIC_* with literal `process.env.X` so Next inlines them at build time:
// `npx convex deploy` provides NEXT_PUBLIC_CONVEX_URL only while building, not at runtime.
// Empty strings count as unset (a variable added in a hosting dashboard without a value is "").
const clean = (value: string | undefined) => value?.trim() || undefined;

const convexUrl = clean(process.env.NEXT_PUBLIC_CONVEX_URL);
if (!convexUrl) {
  throw new Error(
    "NEXT_PUBLIC_CONVEX_URL is not set. On Vercel it is provided by the build command `npx convex deploy --cmd 'pnpm build'` (vercel.json); locally it comes from .env.local."
  );
}

// The HTTP actions host (where Better Auth runs) has the same name on .convex.site.
const convexSiteUrl =
  clean(process.env.NEXT_PUBLIC_CONVEX_SITE_URL) ??
  clean(process.env.CONVEX_SITE_URL) ??
  convexUrl.replace(/\.convex\.cloud\/?$/, ".convex.site");

export const {
  handler,
  preloadAuthQuery,
  isAuthenticated,
  getToken,
  fetchAuthQuery,
  fetchAuthMutation,
  fetchAuthAction,
} = convexBetterAuthNextJs({ convexUrl, convexSiteUrl });
