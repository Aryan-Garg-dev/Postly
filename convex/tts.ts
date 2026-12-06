import { internalAction, mutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import { chunkText } from "./lib/richText";
import { rateLimiter } from "./rateLimits";
import { getOptionalUser } from "./utils";

// Deepgram Aura-2 rejects requests over 2000 characters.
const TTS_CHUNK = 1900;
const MAX_CHARS = 60_000;
const VOICE = () => process.env.DEEPGRAM_VOICE ?? "aura-2-thalia-en";

/**
 * Ask for the "Listen" audio of a post. Generated once on first request, then
 * served from Convex storage; edits invalidate it (see posts.savePost).
 */
export const requestAudio = mutation({
  args: { postId: v.id("posts"), clientId: v.string() },
  handler: async (ctx, { postId, clientId }) => {
    const post = await ctx.db.get(postId);
    if (!post || (post.status !== undefined && post.status !== "published")) throw new ConvexError("Post not found");
    if (!process.env.DEEPGRAM_API_KEY) throw new ConvexError("Audio isn't configured on this server yet");
    if (post.audioStorageId && post.audioStatus === "ready") return "ready" as const;
    if (post.audioStatus === "generating") return "generating" as const;

    const user = await getOptionalUser(ctx);
    const key = user?._id ?? `anon:${clientId.slice(0, 64)}`;
    await rateLimiter.limit(ctx, "tts", { key, throws: true });

    const version = post.contentVersion ?? 1;
    await ctx.db.patch(postId, { audioStatus: "generating" });
    await ctx.scheduler.runAfter(0, internal.tts.generate, { postId, version });
    return "generating" as const;
  },
});

async function speak(text: string, attempt = 0): Promise<ArrayBuffer> {
  const url = `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(VOICE())}&encoding=mp3&bit_rate=48000`;
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: `Token ${process.env.DEEPGRAM_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (res.status === 429 && attempt < 3) {
    await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    return speak(text, attempt + 1);
  }
  if (!res.ok) throw new Error(`Deepgram ${res.status}: ${(await res.text().catch(() => "")).slice(0, 200)}`);
  return await res.arrayBuffer();
}

export const generate = internalAction({
  args: { postId: v.id("posts"), version: v.number() },
  handler: async (ctx, { postId, version }) => {
    try {
      const post = await ctx.runQuery(internal.posts.getInternal, { postId });
      if (!post) return;
      const text = `${post.title}.\n\n${post.contentText ?? ""}`.slice(0, MAX_CHARS);
      const chunks = chunkText(text, TTS_CHUNK);

      // Small fixed concurrency, results kept in order.
      const parts: ArrayBuffer[] = new Array(chunks.length);
      let next = 0;
      const worker = async () => {
        while (next < chunks.length) {
          const i = next++;
          parts[i] = await speak(chunks[i]);
        }
      };
      await Promise.all([worker(), worker(), worker()]);

      // MP3 frames are self-delimiting, so same-format segments can be joined byte-wise.
      const storageId = await ctx.storage.store(new Blob(parts, { type: "audio/mpeg" }));
      await ctx.runMutation(internal.posts.setAudio, { postId, version, status: "ready", storageId });
    } catch (error) {
      console.error("tts generate failed", postId, error);
      await ctx.runMutation(internal.posts.setAudio, { postId, version, status: "failed" });
    }
  },
});
