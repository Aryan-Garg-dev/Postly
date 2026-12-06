export const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export function timeAgo(ms: number, now = Date.now()) {
  const s = Math.max(1, Math.round((now - ms) / 1000));
  const units: [number, string][] = [[31536000, "y"], [2592000, "mo"], [604800, "w"], [86400, "d"], [3600, "h"], [60, "m"]];
  for (const [secs, label] of units) if (s >= secs) return `${Math.floor(s / secs)}${label} ago`;
  return "just now";
}

export const compactNumber = (n: number) => new Intl.NumberFormat("en", { notation: "compact" }).format(n);

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("") || "?";

/** Pull a readable message out of a Convex/fetch error (ConvexError data or message). */
export function errorMessage(error: unknown, fallback = "Something went wrong"): string {
  // @convex-dev/rate-limiter throws ConvexError({ kind: "RateLimited", retryAfter }).
  if (error && typeof error === "object" && "data" in error) {
    const data = (error as { data: unknown }).data as { kind?: string; retryAfter?: number } | null;
    if (data && typeof data === "object" && data.kind === "RateLimited") {
      const secs = Math.ceil((data.retryAfter ?? 0) / 1000);
      return secs > 0 ? `You're doing that too often. Try again in ${secs}s.` : "You're doing that too often. Please wait a moment.";
    }
  }
  if (error && typeof error === "object" && "data" in error && typeof (error as { data: unknown }).data === "string") {
    return (error as { data: string }).data;
  }
  if (error instanceof Error) {
    if (/rate ?limit/i.test(error.message)) return "You're doing that too often. Please wait a moment.";
    // Uncaught server errors include a request id and stack; don't show those.
    const m = error.message.match(/Uncaught ConvexError: (.+?)(\n|$)/);
    if (m) return m[1];
  }
  return fallback;
}
