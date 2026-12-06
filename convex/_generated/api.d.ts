/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as ai from "../ai.js";
import type * as auth from "../auth.js";
import type * as chat from "../chat.js";
import type * as comments from "../comments.js";
import type * as emails from "../emails.js";
import type * as http from "../http.js";
import type * as lib_openrouter from "../lib/openrouter.js";
import type * as lib_richText from "../lib/richText.js";
import type * as lib_sse from "../lib/sse.js";
import type * as migrations from "../migrations.js";
import type * as posts from "../posts.js";
import type * as presence from "../presence.js";
import type * as rateLimits from "../rateLimits.js";
import type * as search from "../search.js";
import type * as seed from "../seed.js";
import type * as tts from "../tts.js";
import type * as utils from "../utils.js";
import type * as votes from "../votes.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  ai: typeof ai;
  auth: typeof auth;
  chat: typeof chat;
  comments: typeof comments;
  emails: typeof emails;
  http: typeof http;
  "lib/openrouter": typeof lib_openrouter;
  "lib/richText": typeof lib_richText;
  "lib/sse": typeof lib_sse;
  migrations: typeof migrations;
  posts: typeof posts;
  presence: typeof presence;
  rateLimits: typeof rateLimits;
  search: typeof search;
  seed: typeof seed;
  tts: typeof tts;
  utils: typeof utils;
  votes: typeof votes;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  betterAuth: import("@convex-dev/better-auth/_generated/component.js").ComponentApi<"betterAuth">;
  presence: import("@convex-dev/presence/_generated/component.js").ComponentApi<"presence">;
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
