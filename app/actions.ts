"use server"

import { fetchMutation } from "convex/nextjs";
import z from "zod";
import { postSchema } from "./schemas/blog";
import { api } from "@/convex/_generated/api";
import { redirect } from "next/navigation";
import { getToken } from "@/lib/auth-server";
import { updateTag } from "next/cache";

export async function createBlogAction(values: z.infer<typeof postSchema>) {
  try {
    const parsed = postSchema.safeParse(values);
    if (!parsed.success) throw new Error("Invalid values");

    const token = await getToken();

    const imageURL = await fetchMutation(
      api.posts.generateImageUploadURL,
      {},
      { token }
    );

    const uploadResult = await fetch(imageURL, {
      method: 'POST',
      headers: {
        "Content-Type": parsed.data.image.type
      },
      body: parsed.data.image
    });

    if (!uploadResult.ok) {
      return {
        error: "Failed to upload image"
      }
    }

    const { storageId } = await uploadResult.json();

    await fetchMutation(api.posts.createPost, {
      content: parsed.data.content,
      title: parsed.data.title,
      imageId: storageId
    }, { token });

    updateTag("blogs");
  } catch {
    return {
      error: "Failed to create blog"
    }
  }

  return redirect("/blog");
}