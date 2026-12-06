import { api } from "@/convex/_generated/api";
import { fetchQuery, preloadQuery, preloadedQueryResult } from "convex/nextjs";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { cacheLife, cacheTag } from "next/cache";
import { getToken } from "@/lib/auth-server";
import { renderPost } from "@/lib/sanitize";
import { buildBlogPostingJsonLd, buildBreadcrumbJsonLd, buildMetadata, jsonLd } from "@/lib/seo";
import { PostView } from "@/components/post/post-view";
import PostLoading from "./loading";

type Props = { params: Promise<{ slug: string }> };

// Public data for metadata, cached so it doesn't block the page shell.
async function getPublic(slug: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("posts", `post:${slug}`);
  try {
    return await fetchQuery(api.posts.getBySlug, { slug });
  } catch {
    return null;
  }
}

// Known slugs are prerendered (and let metadata read params without blocking);
// posts published later still render on demand.
// With Cache Components the list must not be empty (e.g. a fresh production database),
// so fall back to a slug that no post can have; it prerenders the not-found page.
const PLACEHOLDER_SLUG = "__no-posts-yet";

export async function generateStaticParams() {
  try {
    const { posts } = await fetchQuery(api.posts.sitemapEntries, {});
    const slugs = posts.slice(0, 100).map((p) => ({ slug: p.slug }));
    return slugs.length ? slugs : [{ slug: PLACEHOLDER_SLUG }];
  } catch {
    return [{ slug: PLACEHOLDER_SLUG }];
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPublic(slug);
  if (!post) return { title: "Post not found", robots: { index: false } };
  return buildMetadata({
    title: post.title,
    description: post.description ?? post.summary ?? post.excerpt.slice(0, 160),
    path: `/blog/${post.slug}`,
    image: post.imageURL,
    type: "article",
    publishedTime: post.publishedAt,
    modifiedTime: post.updatedAt,
    authors: [post.authorName],
    tags: post.tags,
    noIndex: post.status !== "published",
  });
}

export default function Page({ params }: Props) {
  return (
    <Suspense fallback={<PostLoading />}>
      <PostLoader params={params} />
    </Suspense>
  );
}

async function PostLoader({ params }: Props) {
  const { slug } = await params;
  const token = await getToken();
  const preloaded = await preloadQuery(api.posts.getBySlug, { slug }, { token });
  const post = preloadedQueryResult(preloaded);

  if (!post) {
    // Old links used the document id: send them to the slug URL.
    const newSlug = await fetchQuery(api.posts.slugForLegacyId, { id: slug }).catch(() => null);
    if (newSlug) permanentRedirect(`/blog/${newSlug}`);
    notFound();
  }

  const { html, toc } = renderPost(post.content);
  const description = post.description ?? post.summary ?? post.excerpt;

  return (
    <>
      {post.status === "published" && (
        <>
          <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(buildBlogPostingJsonLd({ ...post, description }))} />
          <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(buildBreadcrumbJsonLd([
            { name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name: post.title, path: `/blog/${post.slug}` },
          ]))} />
        </>
      )}
      <PostView preloaded={preloaded} html={html} toc={toc} />
    </>
  );
}
