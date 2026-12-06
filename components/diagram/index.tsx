"use client";

import dynamic from "next/dynamic";

export type { DiagramMode } from "./excalidraw-dialog";

/** Excalidraw is large and browser-only, so it loads on first open. */
export const DiagramDialog = dynamic(() => import("./excalidraw-dialog"), { ssr: false });

/** Read a stored image back so it can be reopened in the drawing editor. */
export async function fetchDrawing(url: string): Promise<Blob | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    return res.ok ? await res.blob() : null;
  } catch {
    return null;
  }
}
