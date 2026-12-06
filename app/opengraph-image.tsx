import { OG_SIZE, thumbnailResponse } from "@/lib/thumbnail";
import { siteConfig } from "@/lib/site-config";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = `${siteConfig.name}: write, read, listen and ask`;

/** Default social card for every page that doesn't define its own. */
export default async function OgImage() {
  return thumbnailResponse(
    {
      title: "Write it. Read it. Listen to it. Ask it.",
      tags: ["blogging", "ai", "open to everyone"],
      motif: ["/  slash commands", "◇  diagrams", "Ctrl+K  search", "▶  listen", "?  ask the blog"],
      motifLabel: "postly",
      variant: 0,
    },
    OG_SIZE
  );
}
