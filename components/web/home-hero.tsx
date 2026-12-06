"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRightIcon, SearchIcon, SparklesIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { useSearchPalette } from "./search-palette";

const WORDS = ["Stories", "worth", "reading,", "from", "people", "worth", "hearing."];

export function HomeHero() {
  const reduce = useReducedMotion();
  const { open } = useSearchPalette();
  return (
    <section className="relative isolate py-20 text-center sm:py-28">
      {/* Soft animated blobs */}
      <motion.div aria-hidden className="absolute left-1/2 top-10 -z-10 size-[28rem] -translate-x-1/2 rounded-full bg-primary/15 blur-3xl"
        animate={reduce ? undefined : { scale: [1, 1.08, 1], x: ["-50%", "-46%", "-50%"] }} transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }} />
      <motion.div aria-hidden className="absolute right-10 top-32 -z-10 size-72 rounded-full bg-chart-2/20 blur-3xl"
        animate={reduce ? undefined : { y: [0, 30, 0] }} transition={{ duration: 10, repeat: Infinity, ease: "easeInOut" }} />

      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mx-auto inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 text-xs font-medium text-muted-foreground shadow-xs backdrop-blur">
        <SparklesIcon className="size-3.5 text-primary" /> New: ask questions, get answers cited from every post
      </motion.div>

      <h1 className="mx-auto mt-6 max-w-4xl text-5xl font-semibold leading-[1.05] sm:text-7xl">
        {WORDS.map((w, i) => (
          <motion.span
            key={i}
            className={`inline-block pr-[0.25em] ${w.startsWith("reading") ? "italic text-primary" : ""}`}
            initial={{ opacity: 0, y: reduce ? 0 : 24, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ delay: 0.08 * i, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          >
            {w}
          </motion.span>
        ))}
      </h1>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }} className="mx-auto mt-6 max-w-xl text-lg text-muted-foreground">
        Publish with a beautiful editor, discuss in real time, listen to any article, and let readers search by meaning — not just keywords.
      </motion.p>
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.75 }} className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <Link href="/blog" className={buttonVariants({ size: "lg", className: "group" })}>
          Start reading <ArrowRightIcon className="transition-transform group-hover:translate-x-0.5" />
        </Link>
        <Link href="/create" className={buttonVariants({ size: "lg", variant: "outline" })}>Write a post</Link>
        <button onClick={open} className={buttonVariants({ size: "lg", variant: "ghost" })}><SearchIcon />Search</button>
      </motion.div>
    </section>
  );
}
