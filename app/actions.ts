"use server";

import { fetchMutation, fetchQuery } from "convex/nextjs";
import { updateTag } from "next/cache";
import { ConvexError } from "convex/values";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { getToken } from "@/lib/auth-server";
import { sanitizePostHtml } from "@/lib/sanitize";
import { extractMotif, renderThumbnailPng } from "@/lib/thumbnail";
import { countWords, htmlToText, readingMinutes } from "@/convex/lib/richText";
import { draftSchema, postSchema, type PostFormValues } from "./schemas/blog";

type SaveResult =
  | { ok: true; postId: string; slug: string; status: "draft" | "published"; generatedCover?: { storageId: string; alt: string } }
  | { ok: false; error: string };

/**
 * Save a post (draft or publish). HTML is sanitized here, on the server, before it
 * reaches the database; Convex validates lengths and ownership again.
 */
export async function savePostAction(values: PostFormValues, publish: boolean): Promise<SaveResult> {
  const parsed = (publish ? postSchema : draftSchema).safeParse(values);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid values" };

  const token = await getToken();
  if (!token) return { ok: false, error: "Your session expired. Please sign in again." };

  try {
    const { postId, title, description, tags } = parsed.data;
    let { imageStorageId, imageAlt } = parsed.data;
    const content = parsed.data.content ? sanitizePostHtml(parsed.data.content) : "";

    // Publishing without a cover: generate one from the title, tags and first code block.
    let generatedCover: { storageId: string; alt: string } | undefined;
    if (publish && !imageStorageId) {
      generatedCover = await generateCover(token, title, tags, content);
      if (generatedCover) ({ storageId: imageStorageId, alt: imageAlt } = generatedCover);
    }
    const result = await fetchMutation(
      api.posts.savePost,
      {
        postId: postId as Id<"posts"> | undefined,
        title,
        description,
        content,
        tags,
        imageStorageId: imageStorageId as Id<"_storage"> | undefined,
        imageAlt,
        publish,
      },
      { token }
    );
    updateTag("posts");
    return { ok: true, ...result, generatedCover };
  } catch (error) {
    if (error instanceof ConvexError) {
      const data = error.data as unknown;
      if (typeof data === "string") return { ok: false, error: data };
      if (data && typeof data === "object" && (data as { kind?: string }).kind === "RateLimited") {
        return { ok: false, error: "You're saving too often. Please wait a moment." };
      }
    }
    return { ok: false, error: "Couldn't save the post. Please try again." };
  }
}

/** Render a cover with next/og and upload it to Convex storage as the signed-in user. */
async function generateCover(token: string, title: string, tags: string[], html: string) {
  try {
    const user = await fetchQuery(api.auth.getCurrentUser, {}, { token });
    const motif = extractMotif(html);
    const png = await renderThumbnailPng({
      title, tags, author: user?.name, readingMinutes: readingMinutes(countWords(htmlToText(html))),
      motif: motif.lines, motifLabel: motif.label,
    });
    const uploadUrl = await fetchMutation(api.posts.generateImageUploadURL, {}, { token });
    const res = await fetch(uploadUrl, { method: "POST", headers: { "Content-Type": "image/png" }, body: png });
    if (!res.ok) return undefined;
    const { storageId } = (await res.json()) as { storageId: string };
    return { storageId, alt: `Cover image for "${title}"` };
  } catch (error) {
    console.error("Cover generation failed", error);
    return undefined; // publishing still works without a cover
  }
}
