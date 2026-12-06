"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import Link from "next/link";
import { ArrowRightIcon, FlameIcon, SparklesIcon, HeadphonesIcon, BrainCircuitIcon } from "lucide-react";
import { PostCard, PostCardSkeleton } from "./post-card";
import { Reveal } from "@/components/motion/reveal";
import { PopularTags } from "./popular-tags";

export function TrendingSection() {
  const posts = useQuery(api.posts.trending, { limit: 6 });
  return (
    <section className="py-12">
      <Reveal inView className="mb-6 flex items-end justify-between">
        <h2 className="flex items-center gap-2 text-3xl font-semibold"><FlameIcon className="size-6 text-chart-4" />Trending now</h2>
        <Link href="/blog" className="group inline-flex items-center gap-1 text-sm font-medium text-primary">All posts<ArrowRightIcon className="size-4 transition-transform group-hover:translate-x-0.5" /></Link>
      </Reveal>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {posts === undefined
          ? Array.from({ length: 3 }).map((_, i) => <PostCardSkeleton key={i} />)
          : posts.map((p, i) => (
              <Reveal inView key={p._id} delay={i * 0.06}><PostCard post={p} priority={i < 3} /></Reveal>
            ))}
      </div>
    </section>
  );
}

const FEATURES = [
  { icon: BrainCircuitIcon, title: "Search by meaning", body: "“How do I speed up my site?” finds the Core Web Vitals post, even without matching words." },
  { icon: SparklesIcon, title: "Ask this blog", body: "Chat with an assistant that answers from published posts — with citations you can click." },
  { icon: HeadphonesIcon, title: "Listen to any article", body: "Natural text-to-speech for every post. Great on a walk, great for accessibility." },
];

export function FeatureStrip() {
  return (
    <section className="grid gap-4 py-12 md:grid-cols-3">
      {FEATURES.map((f, i) => (
        <Reveal inView key={f.title} delay={i * 0.08} className="group rounded-2xl border bg-card p-6 shadow-xs transition-all hover:-translate-y-1 hover:shadow-md">
          <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary transition-transform group-hover:scale-110 group-hover:rotate-3">
            <f.icon className="size-5" />
          </div>
          <h3 className="font-serif text-xl font-semibold">{f.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.body}</p>
        </Reveal>
      ))}
    </section>
  );
}

export function TopicsSection() {
  return (
    <section className="py-12">
      <Reveal inView><h2 className="mb-6 text-3xl font-semibold">Explore topics</h2></Reveal>
      <PopularTags />
    </section>
  );
}
