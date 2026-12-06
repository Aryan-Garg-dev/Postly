import { Suspense } from "react";
import { buildMetadata } from "@/lib/seo";
import { EditPostClient } from "./edit-client";

export const metadata = buildMetadata({ title: "Edit post", noIndex: true });

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return (
    <Suspense>
      <EditLoader params={params} />
    </Suspense>
  );
}

async function EditLoader({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <EditPostClient slug={slug} />;
}
