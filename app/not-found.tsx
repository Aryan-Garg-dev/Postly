import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md py-32 text-center">
      <p className="font-serif text-8xl font-semibold text-primary/30">404</p>
      <h1 className="mt-4 text-3xl font-semibold">Page not found</h1>
      <p className="mt-3 text-muted-foreground">The page you&apos;re looking for doesn&apos;t exist.</p>
      <div className="mt-8 flex justify-center gap-3">
        <Link href="/blog" className={buttonVariants()}>Browse posts</Link>
        <Link href="/ask" className={buttonVariants({ variant: "outline" })}>Ask the blog</Link>
      </div>
    </div>
  );
}
