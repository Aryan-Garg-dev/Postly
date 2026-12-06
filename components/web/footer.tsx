import Link from "next/link";
import { RssIcon } from "lucide-react";

export default function Footer() {
  return (
    <footer className="mt-24 border-t py-10 text-sm text-muted-foreground">
      <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
        <div className="flex items-baseline gap-2">
          <span className="font-serif text-xl font-semibold text-foreground">Postly<span className="text-primary">.</span></span>
          <span>Stories worth reading.</span>
        </div>
        <nav className="flex items-center gap-5">
          <Link href="/blog" className="hover:text-foreground">Blog</Link>
          <Link href="/ask" className="hover:text-foreground">Ask</Link>
          <Link href="/create" className="hover:text-foreground">Write</Link>
          <a href="/feed.xml" className="inline-flex items-center gap-1 hover:text-foreground"><RssIcon className="size-3.5" />RSS</a>
        </nav>
      </div>
    </footer>
  );
}
