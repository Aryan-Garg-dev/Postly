import { api } from "@/convex/_generated/api";
import { fetchQuery } from "convex/nextjs";
import { cacheLife, cacheTag } from "next/cache";
import { Feed } from "@/components/web/feed";
import { PopularTags } from "@/components/web/popular-tags";
import { Reveal } from "@/components/motion/reveal";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Blog",
  description: "The latest stories, ideas and tutorials from the Postly community.",
  path: "/blog",
});

// First page rendered on the server (for crawlers and a fast first paint);
// the client then takes over with a live, paginated query.
async function getInitialPosts() {
  "use cache";
  cacheLife("minutes");
  cacheTag("posts");
  try {
    const page = await fetchQuery(api.posts.listPublished, { paginationOpts: { numItems: 9, cursor: null }, sort: "latest" });
    return page.page;
  } catch {
    return [];
  }
}

export default async function Page() {
  const initial = await getInitialPosts();
  return (
    <div className="py-12">
      <Reveal className="mb-10 max-w-2xl">
        <p className="text-sm font-medium uppercase tracking-widest text-primary">The blog</p>
        <h1 className="mt-3 text-5xl font-semibold leading-tight">Fresh ideas, every day.</h1>
        <p className="mt-4 text-lg text-muted-foreground">Stories, tutorials and opinions from the community. Every post comes with an AI summary so you can decide what to read first.</p>
      </Reveal>
      <PopularTags className="mb-8" />
      <Feed initial={initial} />
    </div>
  );
}
