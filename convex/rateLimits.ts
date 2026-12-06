import { RateLimiter, MINUTE, HOUR } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

// Per-key quotas. Keys are user ids, or an anonymous client id for public AI features.
export const rateLimiter = new RateLimiter(components.rateLimiter, {
  savePost: { kind: "token bucket", rate: 60, period: HOUR, capacity: 20 },
  publishPost: { kind: "token bucket", rate: 10, period: HOUR, capacity: 5 },
  comment: { kind: "token bucket", rate: 10, period: MINUTE, capacity: 5 },
  vote: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 30 },
  upload: { kind: "token bucket", rate: 30, period: HOUR, capacity: 10 },
  search: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 15 },
  ask: { kind: "token bucket", rate: 20, period: HOUR, capacity: 5 },
  askGlobal: { kind: "token bucket", rate: 500, period: HOUR, capacity: 100 },
  aiAssist: { kind: "token bucket", rate: 40, period: HOUR, capacity: 10 },
  tts: { kind: "token bucket", rate: 10, period: HOUR, capacity: 3 },
});
