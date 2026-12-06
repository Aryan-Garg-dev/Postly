import { NextResponse } from "next/server";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import { fetchAuthQuery, isAuthenticated } from "@/lib/auth-server";
import { countWords, htmlToText, readingMinutes } from "@/convex/lib/richText";
import { extractMotif, thumbnailResponse } from "@/lib/thumbnail";

const bodySchema = z.object({
  title: z.string().max(200),
  tags: z.array(z.string().max(40)).max(10).default([]),
  html: z.string().max(400_000).default(""),
  author: z.string().max(80).optional(),
  readingMinutes: z.number().int().min(1).max(600).optional(),
  variant: z.number().int().min(0).max(100).optional(),
});

/** POST /api/thumbnail → 1600×900 PNG cover for the editor's "Generate cover" button. Signed-in users only. */
export async function POST(request: Request) {
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Sign in to generate covers" }, { status: 401 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const { html, ...rest } = parsed.data;
  const motif = extractMotif(html);
  const user = await fetchAuthQuery(api.auth.getCurrentUser, {}).catch(() => null);
  const image = await thumbnailResponse({
    author: user?.name,
    readingMinutes: html ? readingMinutes(countWords(htmlToText(html))) : undefined,
    ...rest,
    motif: motif.lines,
    motifLabel: motif.label,
  });
  return new Response(image.body, { headers: { "Content-Type": "image/png", "Cache-Control": "no-store" } });
}
