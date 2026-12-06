"use client";

import { useSearchParams } from "next/navigation";
import { AskChat } from "@/components/ask/ask-chat";

export function AskPageClient() {
  const q = useSearchParams().get("q") ?? undefined;
  return <AskChat initialQuestion={q} showHistory />;
}
