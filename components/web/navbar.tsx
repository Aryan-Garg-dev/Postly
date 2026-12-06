"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { useState } from "react";
import { useAuthState } from "@/hooks/use-auth-state";
import { MenuIcon, PenLineIcon, SearchIcon, SparklesIcon } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./user-menu";
import { useSearchPalette } from "./search-palette";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/blog", label: "Blog" },
  { href: "/ask", label: "Ask" },
];

export default function Navbar() {
  const pathname = usePathname();
  const { isAuthenticated, isLoading } = useAuthState();
  const { open } = useSearchPalette();
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setScrolled(y > 8));

  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className={cn(
        "sticky top-0 z-40 -mx-4 px-4 md:-mx-6 md:px-6 lg:-mx-8 lg:px-8 transition-[background-color,box-shadow,backdrop-filter] duration-300",
        scrolled ? "bg-background/75 backdrop-blur-lg shadow-[0_1px_0_var(--border)]" : "bg-transparent"
      )}
    >
      <nav className="flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="group flex items-baseline" aria-label="Postly home">
            <span className="font-serif text-[1.75rem] font-semibold tracking-tight">Postly</span>
            <motion.span className="font-serif text-[1.75rem] font-semibold text-primary" whileHover={{ scale: 1.4 }} transition={{ type: "spring", stiffness: 400 }}>.</motion.span>
          </Link>
          <div className="hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={cn("relative rounded-md px-3 py-1.5 text-sm font-medium transition-colors", active(l.href) ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                {active(l.href) && (
                  <motion.span layoutId="nav-pill" className="absolute inset-0 -z-10 rounded-md bg-accent" transition={{ type: "spring", stiffness: 380, damping: 30 }} />
                )}
                {l.label === "Ask" ? <span className="inline-flex items-center gap-1"><SparklesIcon className="size-3.5 text-primary" />Ask</span> : l.label}
              </Link>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={open}
            className="hidden h-9 w-60 items-center gap-2 rounded-lg border bg-card/60 px-3 text-sm text-muted-foreground shadow-xs transition-colors hover:bg-accent sm:flex"
          >
            <SearchIcon className="size-4" />
            <span className="flex-1 text-left">Search posts…</span>
            <kbd className="rounded border bg-muted px-1.5 font-mono text-[10px]">Ctrl K</kbd>
          </button>
          <Button variant="ghost" size="icon" className="sm:hidden" onClick={open} aria-label="Search"><SearchIcon /></Button>
          <ThemeToggle />
          {isLoading ? (
            <div className="size-9 animate-pulse rounded-full bg-muted" />
          ) : isAuthenticated ? (
            <>
              <Link href="/create" className={cn(buttonVariants({ size: "sm" }), "hidden md:inline-flex")}><PenLineIcon />Write</Link>
              <UserMenu />
            </>
          ) : (
            <div className="hidden items-center gap-1.5 md:flex">
              <Link className={buttonVariants({ variant: "ghost", size: "sm" })} href="/auth/login">Sign in</Link>
              <Link className={buttonVariants({ size: "sm" })} href="/auth/sign-up">Get started</Link>
            </div>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label="Open menu"><MenuIcon /></Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72 p-6">
              <SheetTitle className="font-serif text-2xl">Postly<span className="text-primary">.</span></SheetTitle>
              <div className="mt-6 flex flex-col gap-1">
                {[...LINKS, { href: "/create", label: "Write a post" }, ...(isAuthenticated ? [{ href: "/drafts", label: "My posts" }] : [{ href: "/auth/login", label: "Sign in" }, { href: "/auth/sign-up", label: "Get started" }])].map((l) => (
                  <Link key={l.href} href={l.href} className={cn("rounded-md px-3 py-2 text-base", active(l.href) ? "bg-accent font-medium" : "hover:bg-accent/60")}>{l.label}</Link>
                ))}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
