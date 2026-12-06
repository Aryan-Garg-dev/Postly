"use client";

// Full-screen Excalidraw editor used for in-post diagrams and hand-drawn covers.
// Loaded with next/dynamic (ssr: false) because Excalidraw needs the browser.
//
// Exports are PNGs with the Excalidraw scene embedded in the file (exportEmbedScene),
// so any diagram or cover drawn here can be reopened and edited later from the image alone.

import "@excalidraw/excalidraw/index.css";
import {
  Excalidraw, MainMenu, WelcomeScreen, convertToExcalidrawElements, exportToBlob, loadFromBlob,
} from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI, ExcalidrawInitialDataState } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElementSkeleton } from "@excalidraw/excalidraw/data/transform";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckIcon, LayoutTemplateIcon, Loader2Icon, XIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type DiagramMode = "diagram" | "cover";
type Template = "blank" | "system" | "flow";

export const COVER_SIZE = { width: 1600, height: 900 } as const;
const COVER_FRAME_NAME = "Cover · 1600×900";

type Props = {
  mode: DiagramMode;
  /** PNG previously exported from here (scene embedded). Opens it for editing. */
  source?: Blob | null;
  /** Used to prefill the cover template. */
  title?: string;
  onClose: () => void;
  onSave: (file: File) => Promise<void> | void;
};

// ───────────────────────── templates ─────────────────────────

const box = (id: string, x: number, y: number, text: string, color = "#a5d8ff", w = 200, h = 80): ExcalidrawElementSkeleton => ({
  type: "rectangle", id, x, y, width: w, height: h, backgroundColor: color, fillStyle: "solid", roundness: { type: 3 },
  label: { text, fontSize: 20 },
});
const arrow = (from: string, to: string, x: number, y: number, dx: number, dy: number, text?: string): ExcalidrawElementSkeleton => ({
  type: "arrow", x, y, width: dx, height: dy, points: [[0, 0], [dx, dy]],
  start: { id: from }, end: { id: to }, ...(text ? { label: { text, fontSize: 16 } } : {}),
});

function templateElements(t: Template) {
  if (t === "system") {
    return convertToExcalidrawElements([
      { type: "text", x: 40, y: -90, text: "System design", fontSize: 32 },
      box("client", 0, 0, "Client\n(web / mobile)", "#ffec99"),
      box("cdn", 0, 160, "CDN", "#ffec99"),
      box("lb", 300, 0, "Load balancer", "#d0bfff"),
      box("api1", 600, -80, "API server", "#a5d8ff"),
      box("api2", 600, 80, "API server", "#a5d8ff"),
      box("cache", 900, -80, "Cache\n(Redis)", "#ffc9c9"),
      box("db", 900, 80, "Database\n(primary)", "#b2f2bb"),
      box("queue", 600, 240, "Queue", "#ffd8a8"),
      box("worker", 900, 240, "Worker", "#a5d8ff"),
      arrow("client", "lb", 200, 40, 100, 0, "HTTPS"),
      arrow("client", "cdn", 100, 80, 0, 80, "assets"),
      arrow("lb", "api1", 500, 30, 100, -70),
      arrow("lb", "api2", 500, 50, 100, 70),
      arrow("api1", "cache", 800, -40, 100, 0),
      arrow("api2", "db", 800, 120, 100, 0),
      arrow("api2", "queue", 700, 160, 0, 80),
      arrow("queue", "worker", 800, 280, 100, 0),
    ], { regenerateIds: false });
  }
  if (t === "flow") {
    return convertToExcalidrawElements([
      { type: "ellipse", id: "start", x: 100, y: 0, width: 200, height: 70, backgroundColor: "#b2f2bb", fillStyle: "solid", label: { text: "Start" } },
      box("step", 100, 140, "Do something"),
      { type: "diamond", id: "check", x: 90, y: 290, width: 220, height: 130, backgroundColor: "#ffec99", fillStyle: "solid", label: { text: "Works?" } },
      box("fix", 420, 315, "Fix it", "#ffc9c9"),
      { type: "ellipse", id: "end", x: 100, y: 500, width: 200, height: 70, backgroundColor: "#b2f2bb", fillStyle: "solid", label: { text: "Ship it" } },
      arrow("start", "step", 200, 70, 0, 70),
      arrow("step", "check", 200, 220, 0, 70),
      arrow("check", "end", 200, 420, 0, 80, "yes"),
      arrow("check", "fix", 310, 355, 110, 0, "no"),
      arrow("fix", "step", 520, 315, -220, -135),
    ], { regenerateIds: false });
  }
  return [];
}

function coverElements(title: string) {
  const { width, height } = COVER_SIZE;
  const text = (title.trim() || "Your title here").slice(0, 80);
  return convertToExcalidrawElements([
    { type: "rectangle", id: "cover-bg", x: 0, y: 0, width, height, backgroundColor: "#1f6f5c", fillStyle: "solid", strokeColor: "transparent", roughness: 0 },
    { type: "ellipse", id: "cover-blob", x: 1050, y: -200, width: 750, height: 750, backgroundColor: "#c9a86a", fillStyle: "hachure", strokeColor: "#c9a86a", opacity: 45 },
    { type: "text", id: "cover-kicker", x: 110, y: 230, text: "POSTLY", fontSize: 32, strokeColor: "#c9a86a" },
    { type: "text", id: "cover-title", x: 110, y: 300, text: wrap(text, 22), fontSize: 92, strokeColor: "#f5f1e8" },
    { type: "frame", id: "cover-frame", x: 0, y: 0, width, height, name: COVER_FRAME_NAME, children: ["cover-bg", "cover-blob", "cover-kicker", "cover-title"] },
  ], { regenerateIds: false });
}

/** Naive word wrap for template text. */
function wrap(s: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of s.split(/\s+/)) {
    if ((line + " " + word).trim().length > max && line) { lines.push(line); line = word; }
    else line = (line + " " + word).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 4).join("\n");
}

// ───────────────────────── component ─────────────────────────

export default function ExcalidrawDialog({ mode, source, title = "", onClose, onSave }: Props) {
  const { resolvedTheme } = useTheme();
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const [initial, setInitial] = useState<ExcalidrawInitialDataState | null | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [fromTemplate, setFromTemplate] = useState(false);

  // Restore the scene from an existing export, or start from a template.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let data: ExcalidrawInitialDataState | null = null;
      if (source) {
        try {
          const restored = await loadFromBlob(source, null, null);
          data = { elements: restored.elements, files: restored.files, appState: { viewBackgroundColor: restored.appState.viewBackgroundColor } };
        } catch {
          if (mode === "diagram") toast.error("This image has no editable drawing inside. Starting a new one.");
        }
      }
      if (!data) {
        setFromTemplate(mode === "cover");
        data = mode === "cover"
          ? { elements: coverElements(title), appState: { viewBackgroundColor: "#f8f6f1" }, scrollToContent: true }
          : { elements: [], appState: { viewBackgroundColor: "#ffffff" } };
      }
      if (!cancelled) { setInitial(data); setMounted(true); }
    })();
    return () => { cancelled = true; };
    // Only on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Esc is used inside Excalidraw, so closing is explicit; lock page scroll while open.
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  // Template text is measured before Excalidraw's hand-drawn font loads, which clips it.
  // Rebuild the template once fonts are ready, then zoom to fit the frame.
  useEffect(() => {
    if (!api) return;
    let cancelled = false;
    (async () => {
      if (fromTemplate) {
        await document.fonts.load("32px Excalifont").catch(() => null);
        await document.fonts.ready;
        if (cancelled) return;
        api.updateScene({ elements: coverElements(title) });
      }
      api.scrollToContent(undefined, { fitToContent: true });
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, fromTemplate]);

  const applyTemplate = (t: Template) => {
    if (!api) return;
    const hasContent = api.getSceneElements().length > 0;
    if (hasContent && !window.confirm("Replace the current drawing with this template?")) return;
    api.updateScene({ elements: templateElements(t) });
    api.scrollToContent(undefined, { fitToContent: true, animate: true });
  };

  const save = async () => {
    if (!api) return;
    const elements = api.getSceneElements();
    if (!elements.length) return toast.error("Draw something first");
    setSaving(true);
    try {
      const frame = mode === "cover" ? elements.find((e) => e.type === "frame" && e.name === COVER_FRAME_NAME) ?? null : null;
      const blob = await exportToBlob({
        elements,
        files: api.getFiles(),
        mimeType: "image/png",
        appState: { ...api.getAppState(), exportEmbedScene: true, exportBackground: true, exportWithDarkMode: false },
        exportPadding: mode === "cover" ? 0 : 32,
        ...(frame
          ? { exportingFrame: frame as never }
          : { getDimensions: (w: number, h: number) => { const scale = Math.min(2, 2400 / Math.max(w, h)); return { width: w * scale, height: h * scale, scale }; } }),
      });
      await onSave(new File([blob], mode === "cover" ? "cover.png" : "diagram.png", { type: "image/png" }));
      onClose();
    } catch (e) {
      console.error(e);
      toast.error("Couldn't export the drawing");
    } finally {
      setSaving(false);
    }
  };

  const content = (
    <div role="dialog" aria-modal="true" aria-label={mode === "cover" ? "Draw a cover" : "Draw a diagram"} className="fixed inset-0 z-[70] flex flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b px-3 sm:px-4">
        <Button type="button" variant="ghost" size="icon" onClick={onClose} aria-label="Close without saving"><XIcon /></Button>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{mode === "cover" ? "Draw a cover" : source ? "Edit diagram" : "New diagram"}</p>
          <p className="hidden truncate text-xs text-muted-foreground sm:block">
            {mode === "cover" ? "Everything inside the 1600×900 frame becomes your cover." : "Saved into your post as an image you can edit again later."}
          </p>
        </div>
        {mode === "diagram" && (
          <div className="ml-auto hidden items-center gap-1 md:flex" role="group" aria-label="Templates">
            <LayoutTemplateIcon className="mr-1 size-4 text-muted-foreground" />
            {([["blank", "Blank"], ["system", "System design"], ["flow", "Flowchart"]] as const).map(([t, label]) => (
              <Button key={t} type="button" size="sm" variant="ghost" onClick={() => t === "blank" ? api?.resetScene() : applyTemplate(t)}>{label}</Button>
            ))}
          </div>
        )}
        <div className={cn("flex items-center gap-2", mode === "cover" ? "ml-auto" : "md:ml-2 ml-auto")}>
          <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="button" onClick={save} disabled={saving || !api}>
            {saving ? <Loader2Icon className="animate-spin" /> : <CheckIcon />}
            {mode === "cover" ? "Use as cover" : source ? "Update diagram" : "Insert diagram"}
          </Button>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        {mounted && initial !== undefined ? (
          <Excalidraw
            excalidrawAPI={setApi}
            initialData={initial}
            theme={resolvedTheme === "dark" ? "dark" : "light"}
            name={mode === "cover" ? "postly-cover" : "postly-diagram"}
            UIOptions={{ canvasActions: { loadScene: true, export: false, saveAsImage: true, saveToActiveFile: false, toggleTheme: false } }}
          >
            <MainMenu>
              <MainMenu.DefaultItems.LoadScene />
              <MainMenu.DefaultItems.SaveAsImage />
              <MainMenu.DefaultItems.ClearCanvas />
              <MainMenu.Separator />
              <MainMenu.DefaultItems.ChangeCanvasBackground />
              <MainMenu.DefaultItems.Help />
            </MainMenu>
            <WelcomeScreen>
              <WelcomeScreen.Hints.ToolbarHint />
              <WelcomeScreen.Hints.HelpHint />
              <WelcomeScreen.Center>
                <WelcomeScreen.Center.Heading>
                  {mode === "cover" ? "Design your cover" : "Sketch a diagram, flow or system design"}
                </WelcomeScreen.Center.Heading>
              </WelcomeScreen.Center>
            </WelcomeScreen>
          </Excalidraw>
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground"><Loader2Icon className="mr-2 size-4 animate-spin" />Loading canvas…</div>
        )}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
