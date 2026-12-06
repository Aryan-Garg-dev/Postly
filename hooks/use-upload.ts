"use client";

import { useMutation } from "convex/react";
import { useCallback } from "react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

/** Upload a file straight from the browser to Convex storage. */
export function useUpload() {
  const generateUploadUrl = useMutation(api.posts.generateImageUploadURL);
  const resolveUrl = useMutation(api.posts.getUploadedImageUrl);

  const upload = useCallback(async (file: File): Promise<Id<"_storage">> => {
    const url = await generateUploadUrl();
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
    if (!res.ok) throw new Error("Upload failed");
    const { storageId } = (await res.json()) as { storageId: Id<"_storage"> };
    return storageId;
  }, [generateUploadUrl]);

  /** Upload and return a public URL (for images inside the post body). */
  const uploadForUrl = useCallback(async (file: File) => {
    const storageId = await upload(file);
    const url = await resolveUrl({ storageId });
    if (!url) throw new Error("Upload failed");
    return url;
  }, [upload, resolveUrl]);

  return { upload, uploadForUrl };
}
