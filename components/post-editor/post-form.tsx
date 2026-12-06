"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Editor } from "@tiptap/react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2Icon, CloudIcon, EyeIcon, Loader2Icon, PencilIcon, SendIcon, SparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { savePostAction } from "@/app/actions";
import { postSchema, type PostFormValues } from "@/app/schemas/blog";
import { POST_LIMITS, readingMinutes } from "@/convex/lib/richText";
import type { EditorStats } from "@/components/web/rich-text-editor";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useUpload } from "@/hooks/use-upload";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { CoverField } from "./cover-field";
import { TagInput } from "./tag-input";
import { AiAssistant } from "./ai-assistant";

// Tiptap is browser-only, so skip SSR for the editor.
const RichTextEditor = dynamic(() => import("@/components/web/rich-text-editor"), {
  ssr: false,
  loading: () => <Skeleton className="h-[26rem] w-full rounded-2xl" />,
});

export type InitialPost = {
  _id: string;
  slug: string;
  title: string;
  description: string;
  content: string;
  tags: string[];
  imageStorageId: string | null;
  imageURL: string | null;
  imageAlt: string;
  status: "draft" | "published";
};

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved"; at: number } | { kind: "error"; message: string };

export function PostForm({ initial }: { initial?: InitialPost }) {
  const router = useRouter();
  const features = useQuery(api.ai.isEnabled);
  const { uploadForUrl } = useUpload();
  const [isPending, startTransition] = useTransition();
  const [postId, setPostId] = useState<string | undefined>(initial?._id);
  const [status, setStatus] = useState<"draft" | "published">(initial?.status ?? "draft");
  const [save, setSave] = useState<SaveState>({ kind: "idle" });
  const [stats, setStats] = useState<EditorStats>({ words: 0, characters: 0 });
  const [editor, setEditor] = useState<Editor | null>(null);
  const [preview, setPreview] = useState(false);
  const [coverUploading, setCoverUploading] = useState(false);
  const dirty = useRef(false);
  const savingRef = useRef(false);

  const form = useForm<PostFormValues>({
    resolver: zodResolver(postSchema),
    mode: "onTouched",
    defaultValues: {
      postId: initial?._id,
      title: initial?.title ?? "",
      description: initial?.description ?? "",
      content: initial?.content ?? "",
      tags: initial?.tags ?? [],
      imageStorageId: initial?.imageStorageId ?? undefined,
      imageAlt: initial?.imageAlt ?? "",
    },
  });
  const values = useWatch({ control: form.control });

  // Track unsaved changes (ignores the initial render).
  useEffect(() => {
    const sub = form.watch(() => { dirty.current = true; });
    return () => sub.unsubscribe();
  }, [form]);

  const persist = useCallback(async (publish: boolean, opts: { silent?: boolean } = {}) => {
    if (savingRef.current) return null;
    savingRef.current = true;
    setSave({ kind: "saving" });
    const data = { ...form.getValues(), postId };
    const result = await savePostAction(data, publish);
    savingRef.current = false;
    if (!result.ok) {
      setSave({ kind: "error", message: result.error });
      if (!opts.silent) toast.error(result.error);
      return null;
    }
    dirty.current = false;
    if (result.generatedCover) {
      form.setValue("imageStorageId", result.generatedCover.storageId);
      form.setValue("imageAlt", result.generatedCover.alt);
    }
    setSave({ kind: "saved", at: Date.now() });
    setStatus(result.status);
    if (!postId) {
      setPostId(result.postId);
      form.setValue("postId", result.postId);
      // The URL stays on /create: in Next 16 even history.replaceState triggers a
      // route render, which would remount the editor mid-typing. The draft is
      // reachable from "My posts" and the edit URL after this.
    }
    return result;
  }, [form, postId]);

  // Autosave drafts 4s after the last change. Published posts only save explicitly,
  // so half-finished edits never go live.
  useEffect(() => {
    if (status === "published" || coverUploading) return;
    const hasSomething = (values.title?.trim() || "") !== "" || (values.content ?? "") !== "";
    if (!dirty.current || !hasSomething) return;
    const t = setTimeout(() => { void persist(false, { silent: true }); }, 4000);
    return () => clearTimeout(t);
  }, [values, status, persist, coverUploading]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  // Ctrl/Cmd+S saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void persist(status === "published", {}).then((r) => r && toast.success(status === "published" ? "Changes published" : "Draft saved"));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [persist, status]);

  const onPublish = form.handleSubmit(
    () => startTransition(async () => {
      const result = await persist(true);
      if (!result) return;
      toast.success(status === "published" ? "Changes published" : "Your post is live! 🎉");
      router.push(`/blog/${result.slug}`);
    }),
    (errors) => {
      const first = Object.values(errors)[0];
      toast.error(first?.message?.toString() ?? "Please fix the highlighted fields");
    }
  );

  const saveDraft = () => startTransition(async () => {
    const r = await persist(false);
    if (r) toast.success(status === "published" ? "Moved back to drafts" : "Draft saved");
  });

  const minutes = readingMinutes(stats.words);

  return (
    <form onSubmit={onPublish} className="grid gap-8 py-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-5">
        <div className="flex items-center justify-between">
          <SaveIndicator state={save} status={status} />
          <div className="inline-flex rounded-lg border bg-card p-0.5 text-sm">
            {[{ v: false, label: "Write", icon: PencilIcon }, { v: true, label: "Preview", icon: EyeIcon }].map((t) => (
              <button key={t.label} type="button" onClick={() => setPreview(t.v)} className={cn("relative flex items-center gap-1.5 rounded-md px-3 py-1", preview === t.v ? "text-foreground" : "text-muted-foreground")}>
                {preview === t.v && <motion.span layoutId="write-preview" className="absolute inset-0 rounded-md bg-accent" />}
                <t.icon className="relative size-3.5" /><span className="relative">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <Controller name="imageStorageId" control={form.control} render={({ field }) => (
          <CoverField
            storageId={field.value}
            initialUrl={initial?.imageURL}
            alt={values.imageAlt ?? ""}
            title={values.title ?? ""}
            tags={values.tags ?? []}
            html={values.content ?? ""}
            aiEnabled={!!features?.ai}
            onChange={(id) => field.onChange(id)}
            onAltChange={(alt) => form.setValue("imageAlt", alt, { shouldDirty: true })}
            onUploadingChange={setCoverUploading}
          />
        )} />

        <Controller name="title" control={form.control} render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <textarea
              {...field}
              rows={1}
              placeholder="Your title…"
              aria-label="Title"
              aria-invalid={fieldState.invalid}
              maxLength={POST_LIMITS.titleMax}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); editor?.commands.focus("start"); } }}
              className="field-sizing-content w-full resize-none bg-transparent font-serif text-4xl font-semibold leading-tight tracking-tight outline-none placeholder:text-muted-foreground/50 sm:text-5xl"
            />
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )} />

        <Controller name="description" control={form.control} render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <Textarea
              {...field}
              rows={2}
              placeholder="A one or two sentence description (shown in search results and link previews)"
              aria-label="Description"
              maxLength={POST_LIMITS.descriptionMax}
              className="resize-none border-0 bg-transparent px-0 text-lg text-muted-foreground shadow-none focus-visible:ring-0"
            />
            <div className="flex justify-end text-xs text-muted-foreground">{(field.value ?? "").length}/{POST_LIMITS.descriptionMax}</div>
          </Field>
        )} />

        <Controller name="content" control={form.control} render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <div className={cn(preview && "hidden")}>
              <RichTextEditor
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                onStats={setStats}
                onReady={setEditor}
                onUploadImage={uploadForUrl}
                invalid={fieldState.invalid}
              />
            </div>
            {preview && (
              <div className="min-h-[22rem] rounded-2xl border bg-card px-6 py-5 sm:px-10">
                {field.value ? (
                  // The author's own editor output, shown back only to them.
                  <div className="prose prose-postly max-w-none" dangerouslySetInnerHTML={{ __html: field.value }} />
                ) : (
                  <p className="text-muted-foreground">Nothing to preview yet.</p>
                )}
              </div>
            )}
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )} />
      </div>

      <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
        <Panel>
          <div className="mb-4 grid grid-cols-3 gap-2 text-center">
            <Stat label="words" value={stats.words} />
            <Stat label="min read" value={minutes} />
            <Stat label="tags" value={values.tags?.length ?? 0} />
          </div>
          <Button type="submit" className="h-11 w-full" disabled={isPending || coverUploading}>
            {isPending ? <Loader2Icon className="animate-spin" /> : <SendIcon />}
            {status === "published" ? "Update post" : "Publish"}
          </Button>
          <Button type="button" variant="outline" className="mt-2 w-full" onClick={saveDraft} disabled={isPending || coverUploading}>
            {status === "published" ? "Unpublish to draft" : "Save draft"}
          </Button>
          <p className="mt-3 text-center text-[11px] text-muted-foreground">Ctrl+S to save · type “/” in the editor for blocks</p>
        </Panel>

        <Panel title="Tags">
          <Controller name="tags" control={form.control} render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel className="sr-only">Tags</FieldLabel>
              <TagInput value={field.value} onChange={field.onChange} invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )} />
        </Panel>

        {features?.ai && (
          <Panel title={<span className="flex items-center gap-1.5"><SparklesIcon className="size-4 text-primary" />Writing assistant</span>}>
            <AiAssistant
              editor={editor}
              title={values.title ?? ""}
              currentTags={values.tags ?? []}
              onTitle={(t) => form.setValue("title", t, { shouldValidate: true, shouldDirty: true })}
              onDescription={(d) => form.setValue("description", d, { shouldDirty: true })}
              onTags={(tags) => form.setValue("tags", tags, { shouldDirty: true })}
            />
          </Panel>
        )}
      </aside>
    </form>
  );
}

function Panel({ title, children }: { title?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border bg-card p-4 shadow-xs">
      {title && <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">{title}</h2>}
      {children}
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-muted/60 py-2">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={value} initial={{ y: 6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-lg font-semibold tabular-nums">{value}</motion.div>
      </AnimatePresence>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

function SaveIndicator({ state, status }: { state: SaveState; status: "draft" | "published" }) {
  const [, force] = useState(0);
  useEffect(() => {
    const t = setInterval(() => force((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
      <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", status === "published" ? "bg-primary/10 text-primary" : "bg-muted")}>{status === "published" ? "Published" : "Draft"}</span>
      {state.kind === "saving" && <><Loader2Icon className="size-3.5 animate-spin" />Saving…</>}
      {state.kind === "saved" && <><CheckCircle2Icon className="size-3.5 text-primary" />Saved {timeAgo(state.at)}</>}
      {state.kind === "error" && <span className="text-destructive">{state.message}</span>}
      {state.kind === "idle" && status === "draft" && <><CloudIcon className="size-3.5" />Autosaves as you type</>}
    </div>
  );
}
