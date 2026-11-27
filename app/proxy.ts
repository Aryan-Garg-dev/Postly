import { NextResponse, NextProxy, MiddlewareConfig } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export const proxy: NextProxy = (req) => {
  const sessionCookie = getSessionCookie(req);

  if (!sessionCookie) return NextResponse.redirect(new URL("/", req.url));

  return NextResponse.next();
}

export const config: MiddlewareConfig = {
  matcher: ["/blog", "/create"]
}