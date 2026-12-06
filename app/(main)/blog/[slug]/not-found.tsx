import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-32 text-center">
      <p className="font-serif text-8xl font-semibold text-primary/30">404</p>
      <h1 className="mt-4 text-3xl font-semibold">This post doesn&apos;t exist</h1>
      <p className="mt-3 text-muted-foreground">It may have been deleted, unpublished, or the link is mistyped.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/blog" className={buttonVariants()}>Browse posts</Link>
        <Link href="/ask" className={buttonVariants({ variant: "outline" })}>Ask the blog</Link>
      </div>
    </div>
  );
}
