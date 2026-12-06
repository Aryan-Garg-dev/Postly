import type { NextConfig } from "next";
import { realpathSync } from "node:fs";

// Uploaded images are served from the Convex deployment's storage host (dev or prod).
const convexHost = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_CONVEX_URL ?? "").hostname;
  } catch {
    return null;
  }
})();

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      { hostname: "images.unsplash.com", protocol: "https" },
      ...(convexHost ? [{ hostname: convexHost, protocol: "https" as const }] : []),
    ]
  },

  // Cover/social-card fonts are read from disk at runtime; make sure they ship with every function.
  outputFileTracingIncludes: {
    "/**": ["./assets/fonts/**/*.ttf"],
  },

  cacheComponents: true,

  // A stray lockfile in the home folder made Next pick the wrong workspace root.
  // realpath gives the folder's true casing on Windows: a root of "...\Blog" when the folder is
  // "...\blog" makes Turbopack load modules twice and breaks HMR ("module factory is not available").
  turbopack: {
    root: realpathSync.native(process.cwd())
  },

  experimental: {
    serverActions: {
      bodySizeLimit: "5mb"
    }
  }
};

export default nextConfig;
