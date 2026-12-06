import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { extractMotif, OG_SIZE, thumbnailResponse } from "@/lib/thumbnail";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Postly post";

/** Social card for posts without a cover (posts with one use the cover as og:image). */
export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await fetchQuery(api.posts.getBySlug, { slug }).catch(() => null);
  if (!post) return thumbnailResponse({ title: "Postly", tags: ["write", "read", "listen", "ask"] }, OG_SIZE);
  const motif = extractMotif(post.content);
  return thumbnailResponse(
    { title: post.title, tags: post.tags, author: post.authorName, readingMinutes: post.readingMinutes, motif: motif.lines, motifLabel: motif.label },
    OG_SIZE
  );
}
