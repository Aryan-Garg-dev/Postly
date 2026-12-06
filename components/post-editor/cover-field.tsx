"use client";

import { useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { AnimatePresence, motion } from "motion/react";
import { ImagePlusIcon, Loader2Icon, PencilRulerIcon, RefreshCwIcon, SparklesIcon, Trash2Icon, WandSparklesIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { COVER_MAX_BYTES, COVER_TYPES } from "@/app/schemas/blog";
import { useUpload } from "@/hooks/use-upload";
import { errorMessage } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DiagramDialog, fetchDrawing } from "@/components/diagram";

type Props = {
  storageId?: string;
  initialUrl?: string | null;
  alt: string;
  title: string;
  /** Used by "Generate cover". */
  tags?: string[];
  html?: string;
  aiEnabled: boolean;
  onChange: (storageId: string | undefined) => void;
  onAltChange: (alt: string) => void;
  onUploadingChange?: (uploading: boolean) => void;
};

/** Cover image picker: instant local preview, direct upload to Convex storage, AI alt text. */
export function CoverField({ storageId, initialUrl, alt, title, tags = [], html = "", aiEnabled, onChange, onAltChange, onUploadingChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const { upload } = useUpload();
  const generateAlt = useAction(api.ai.altText);
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [altLoading, setAltLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [variant, setVariant] = useState<number | undefined>(undefined);
  const [drawing, setDrawing] = useState<{ source: Blob | null } | null>(null);

  useEffect(() => () => { if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview); }, [preview]);
  useEffect(() => onUploadingChange?.(uploading), [uploading, onUploadingChange]);

  /** Render a cover on the server (next/og) from the title, tags and first code block. */
  const generate = async () => {
    if (!title.trim()) return toast.error("Add a title first");
    setGenerating(true);
    // Each click tries the next palette.
    const next = variant === undefined ? undefined : variant + 1;
    try {
      const res = await fetch("/api/thumbnail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, tags, html, variant: next }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "Failed");
      const blob = await res.blob();
      setVariant((v) => (v === undefined ? 1 : v + 1));
      await pick(new File([blob], "generated-cover.png", { type: "image/png" }), `Cover image for "${title.trim()}"`);
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't generate a cover"));
    } finally {
      setGenerating(false);
    }
  };

  const draw = async () => {
    // A cover drawn here before carries its Excalidraw scene, so it reopens editable.
    const source = preview ? await fetchDrawing(preview) : null;
    setDrawing({ source });
  };

  const pick = async (file: File | undefined, generatedAlt?: string) => {
    if (!file) return;
    if (!COVER_TYPES.includes(file.type)) return toast.error("Use a JPEG, PNG, WebP, GIF or AVIF image");
    if (file.size > COVER_MAX_BYTES) return toast.error("Cover image must be 4 MB or smaller");
    const local = URL.createObjectURL(file);
    const previous = preview;
    setPreview(local); // instant preview before the upload finishes
    setUploading(true);
    try {
      const id = await upload(file);
      onChange(id);
      if (generatedAlt && (!alt || alt.startsWith("Cover image for"))) onAltChange(generatedAlt);
      else if (!alt) onAltChange(file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
    } catch {
      setPreview(previous);
      toast.error("Couldn't upload the image. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const suggestAlt = async () => {
    if (!storageId) return;
    setAltLoading(true);
    try {
      onAltChange(await generateAlt({ storageId: storageId as Id<"_storage">, title }));
      toast.success("Alt text generated");
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't generate alt text"));
    } finally {
      setAltLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      <input ref={input} type="file" accept={COVER_TYPES.join(",")} hidden onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
      <AnimatePresence mode="wait" initial={false}>
        {preview ? (
          <motion.div key="preview" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="group relative aspect-[16/7] overflow-hidden rounded-2xl border bg-muted">
            {/* eslint-disable-next-line @next/next/no-img-element -- blob: previews can't use next/image */}
            <img src={preview} alt={alt || "Cover preview"} className={cn("size-full object-cover transition", uploading && "scale-[1.01] blur-[2px] brightness-90")} />
            {(uploading || generating) && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="flex items-center gap-2 rounded-full bg-background/90 px-4 py-2 text-sm font-medium shadow"><Loader2Icon className="size-4 animate-spin" />{generating ? "Generating…" : "Uploading…"}</span>
              </div>
            )}
            {!uploading && (
              <div className="absolute right-3 top-3 flex gap-2 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                <Button type="button" size="sm" variant="secondary" onClick={() => input.current?.click()}><RefreshCwIcon />Replace</Button>
                <Button type="button" size="sm" variant="secondary" onClick={generate} disabled={generating}>{generating ? <Loader2Icon className="animate-spin" /> : <WandSparklesIcon />}Regenerate</Button>
                <Button type="button" size="sm" variant="secondary" onClick={draw}><PencilRulerIcon />Draw</Button>
                <Button type="button" size="sm" variant="secondary" onClick={() => { setPreview(null); onChange(undefined); onAltChange(""); }} aria-label="Remove cover"><Trash2Icon /></Button>
              </div>
            )}
          </motion.div>
        ) : (
          <motion.button
            key="drop"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => { e.preventDefault(); setDragging(false); void pick(e.dataTransfer.files?.[0]); }}
            className={cn(
              "flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed py-10 text-muted-foreground transition-all",
              dragging ? "scale-[1.01] border-primary bg-primary/5 text-primary" : "hover:border-primary/50 hover:bg-accent/40"
            )}
          >
            <ImagePlusIcon className="size-7" />
            <span className="text-sm font-medium">Add a cover image</span>
            <span className="text-xs">Drag & drop or click · JPEG, PNG, WebP · up to 4 MB</span>
          </motion.button>
        )}
      </AnimatePresence>
      {!preview && (
        <div className="grid grid-cols-2 gap-2">
          <Button type="button" variant="outline" onClick={generate} disabled={generating || uploading}>
            {generating ? <Loader2Icon className="animate-spin" /> : <WandSparklesIcon className="text-primary" />}Generate cover
          </Button>
          <Button type="button" variant="outline" onClick={draw}><PencilRulerIcon className="text-primary" />Draw with Excalidraw</Button>
        </div>
      )}
      {!preview && <p className="text-xs text-muted-foreground">No cover? One is generated automatically when you publish.</p>}
      {drawing && (
        <DiagramDialog mode="cover" source={drawing.source} title={title} onClose={() => setDrawing(null)}
          onSave={async (file) => { await pick(file, `Illustrated cover for "${title.trim() || "this post"}"`); }} />
      )}
      {preview && (
        <div className="flex items-center gap-2">
          <Input value={alt} onChange={(e) => onAltChange(e.target.value)} placeholder="Describe the image for screen readers (alt text)" aria-label="Cover alt text" maxLength={200} className="h-9 text-sm" />
          {aiEnabled && (
            <Button type="button" variant="outline" size="sm" onClick={suggestAlt} disabled={!storageId || uploading || altLoading} className="shrink-0">
              {altLoading ? <Loader2Icon className="animate-spin" /> : <SparklesIcon className="text-primary" />} AI alt text
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
