import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeftIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden bg-primary/[0.07] lg:flex lg:flex-col lg:justify-between lg:p-12 -ml-8 border-r">
        <div className="pointer-events-none absolute -left-24 -top-24 size-96 rounded-full bg-primary/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 right-0 size-96 rounded-full bg-chart-2/20 blur-3xl" />
        <Link href="/" className="relative font-serif text-3xl font-semibold">Postly<span className="text-primary">.</span></Link>
        <blockquote className="relative max-w-md">
          <p className="font-serif text-3xl leading-snug">“The scariest moment is always just before you start.”</p>
          <footer className="mt-4 text-sm text-muted-foreground">— Stephen King, <cite>On Writing</cite></footer>
        </blockquote>
        <p className="relative text-sm text-muted-foreground">Write, discuss, and let an AI that has read every post answer your readers.</p>
      </aside>
      <main className="relative flex items-center justify-center px-4 py-16">
        <Link href="/" className={buttonVariants({ variant: "ghost", size: "sm", className: "absolute left-4 top-4" })}>
          <ArrowLeftIcon className="size-4" /> Home
        </Link>
        <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-2 duration-500">{children}</div>
      </main>
    </div>
  );
}
