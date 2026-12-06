import { Suspense } from "react";
import { buildMetadata } from "@/lib/seo";
import { AskPageClient } from "./ask-client";

export const metadata = buildMetadata({
  title: "Ask this blog",
  description: "Ask questions and get answers grounded in Postly's posts, with citations.",
  path: "/ask",
});

export default function Page() {
  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col py-6">
      <Suspense><AskPageClient /></Suspense>
    </div>
  );
}
