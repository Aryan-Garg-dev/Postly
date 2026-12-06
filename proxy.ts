import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Optimistic gate: only checks that a session cookie exists. Convex functions do
// the real authorization on every call, so a forged cookie gets nothing.
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = !!getSessionCookie(req);

  if (!hasSession) {
    const url = new URL("/auth/login", req.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/create", "/drafts", "/blog/:slug/edit"],
};
