import { Suspense } from "react";
import { buildMetadata } from "@/lib/seo";
import { TagFeed } from "@/components/web/tag-feed";
import { PopularTags } from "@/components/web/popular-tags";

type Props = { params: Promise<{ tag: string }> };

export async function generateMetadata({ params }: Props) {
  const tag = decodeURIComponent((await params).tag);
  return buildMetadata({ title: `#${tag}`, description: `Posts tagged #${tag} on Postly.`, path: `/tags/${encodeURIComponent(tag)}` });
}

export default function Page({ params }: Props) {
  return (
    <div className="py-12">
      <Suspense fallback={<div className="h-40" />}>
        <TagHeader params={params} />
      </Suspense>
    </div>
  );
}

async function TagHeader({ params }: Props) {
  const tag = decodeURIComponent((await params).tag);
  return (
    <>
      <p className="text-sm font-medium uppercase tracking-widest text-primary">Topic</p>
      <h1 className="mt-2 text-5xl font-semibold">#{tag}</h1>
      <PopularTags className="my-8" active={tag} />
      <TagFeed tag={tag} />
    </>
  );
}
