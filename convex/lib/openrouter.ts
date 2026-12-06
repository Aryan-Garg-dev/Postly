// Thin OpenRouter client for Convex actions (uses global fetch; no Node APIs).
import { createSseParser, parseChatChunk } from "./sse";

const BASE = "https://openrouter.ai/api/v1";

export const CHAT_MODEL = () => process.env.OPENROUTER_CHAT_MODEL ?? "google/gemini-3.1-flash-lite";
export const EMBED_MODEL = () => process.env.OPENROUTER_EMBED_MODEL ?? "openai/text-embedding-3-small";

export class AiNotConfiguredError extends Error {
  constructor() {
    super("AI features are not configured (OPENROUTER_API_KEY is missing)");
  }
}

export const aiConfigured = () => !!process.env.OPENROUTER_API_KEY;

function headers() {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new AiNotConfiguredError();
  return {
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
    "HTTP-Referer": process.env.SITE_URL ?? "http://localhost:3000",
    "X-Title": "Postly",
  };
}

export type ChatContent = string | Array<{ type: "text"; text: string } | { type: "image_url"; image_url: { url: string } }>;
export type ChatMessage = { role: "system" | "user" | "assistant"; content: ChatContent };

async function post(path: string, body: unknown, signal?: AbortSignal) {
  const res = await fetch(`${BASE}${path}`, { method: "POST", headers: headers(), body: JSON.stringify(body), signal });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    let message = text.slice(0, 300);
    try { message = JSON.parse(text).error?.message ?? message; } catch { /* not JSON */ }
    throw new Error(`OpenRouter ${res.status}: ${message}`);
  }
  return res;
}

export async function embed(input: string[]): Promise<number[][]> {
  if (input.length === 0) return [];
  const res = await post("/embeddings", { model: EMBED_MODEL(), input });
  const json = (await res.json()) as { data: { index: number; embedding: number[] }[] };
  return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
}

export async function chat(messages: ChatMessage[], opts: { maxTokens?: number; temperature?: number } = {}) {
  const res = await post("/chat/completions", {
    model: CHAT_MODEL(),
    messages,
    max_tokens: opts.maxTokens ?? 800,
    temperature: opts.temperature ?? 0.4,
  });
  const json = await res.json();
  return (json.choices?.[0]?.message?.content ?? "") as string;
}

/** Chat with a JSON-schema constrained answer. */
export async function chatJson<T>(messages: ChatMessage[], name: string, schema: object, opts: { maxTokens?: number } = {}): Promise<T> {
  const res = await post("/chat/completions", {
    model: CHAT_MODEL(),
    messages,
    max_tokens: opts.maxTokens ?? 600,
    temperature: 0.3,
    response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
    provider: { require_parameters: true },
  });
  const json = await res.json();
  const content: string = json.choices?.[0]?.message?.content ?? "";
  // Some providers wrap JSON in a code fence despite the schema.
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  return JSON.parse(cleaned) as T;
}

/**
 * Stream a chat completion. `onDelta` receives the accumulated text, throttled
 * to roughly every `flushMs` (plus a final call), so callers can patch a
 * document without a write per token.
 */
export async function chatStream(
  messages: ChatMessage[],
  onFlush: (text: string) => Promise<void>,
  opts: { maxTokens?: number; temperature?: number; flushMs?: number } = {},
): Promise<string> {
  const res = await post("/chat/completions", {
    model: CHAT_MODEL(),
    messages,
    stream: true,
    max_tokens: opts.maxTokens ?? 1200,
    temperature: opts.temperature ?? 0.4,
  });
  if (!res.body) throw new Error("OpenRouter returned no stream");

  let text = "";
  let streamError: string | undefined;
  let lastFlush = 0;
  let flushedLength = 0;
  const parser = createSseParser((data) => {
    const { delta, error } = parseChatChunk(data);
    if (error) streamError = error;
    text += delta;
  });

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parser.push(decoder.decode(value, { stream: true }));
    if (streamError) break;
    const now = Date.now();
    if (now - lastFlush >= (opts.flushMs ?? 150) && text.length !== flushedLength) {
      lastFlush = now;
      flushedLength = text.length;
      await onFlush(text);
    }
  }
  parser.end();
  if (streamError) throw new Error(streamError);
  await onFlush(text);
  return text;
}
