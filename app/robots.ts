import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site-config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/create", "/drafts", "/auth/", "/api/", "/*/edit"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
