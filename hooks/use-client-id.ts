"use client";

import { useSyncExternalStore } from "react";

const KEY = "postly-client-id";

function read() {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    return "anonymous-session";
  }
}

/** Stable random id for this browser, used to own anonymous chats and rate-limit public AI calls. */
export function useClientId(): string | null {
  return useSyncExternalStore(
    () => () => {},
    read,
    () => null,
  );
}
