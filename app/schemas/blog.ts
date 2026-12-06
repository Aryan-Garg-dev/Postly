import { z } from "zod";
import { htmlToText, POST_LIMITS } from "@/convex/lib/richText";

const tag = z.string().trim().min(1).max(POST_LIMITS.tagMax);

/** Shape shared by drafts and published posts. */
const base = z.object({
  postId: z.string().optional(),
  title: z.string().trim().max(POST_LIMITS.titleMax, `Title must be at most ${POST_LIMITS.titleMax} characters`),
  description: z.string().trim().max(POST_LIMITS.descriptionMax, `Keep it under ${POST_LIMITS.descriptionMax} characters`),
  content: z.string().max(POST_LIMITS.contentHtmlMax, "Content is too long"),
  tags: z.array(tag).max(POST_LIMITS.maxTags, `Use at most ${POST_LIMITS.maxTags} tags`),
  imageStorageId: z.string().optional(),
  imageAlt: z.string().trim().max(200, "Keep alt text under 200 characters"),
});

/** Drafts can be incomplete. */
export const draftSchema = base;

/** Publishing needs a real title and body. */
export const postSchema = base.extend({
  title: z.string().trim()
    .min(POST_LIMITS.titleMin, `Title must be at least ${POST_LIMITS.titleMin} characters`)
    .max(POST_LIMITS.titleMax, `Title must be at most ${POST_LIMITS.titleMax} characters`),
  content: z.string()
    .max(POST_LIMITS.contentHtmlMax, "Content is too long")
    .refine((html) => htmlToText(html).length >= POST_LIMITS.contentTextMin, `Write at least ${POST_LIMITS.contentTextMin} characters`),
});

export type PostFormValues = z.infer<typeof base>;

export const COVER_MAX_BYTES = 4 * 1024 * 1024;
export const COVER_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
