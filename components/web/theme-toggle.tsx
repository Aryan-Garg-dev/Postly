"use client";

import { MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "motion/react";
import { Button } from "@/components/ui/button";
import { useSyncExternalStore } from "react";

const useMounted = () => useSyncExternalStore(() => () => {}, () => true, () => false);

/** One-click light/dark toggle with an animated icon swap. */
export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const dark = mounted && resolvedTheme === "dark";
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="relative overflow-hidden"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? "moon" : "sun"}
          initial={{ y: -18, opacity: 0, rotate: -90 }}
          animate={{ y: 0, opacity: 1, rotate: 0 }}
          exit={{ y: 18, opacity: 0, rotate: 90 }}
          transition={{ duration: 0.25 }}
          className="flex"
        >
          {dark ? <MoonIcon className="size-[1.15rem]" /> : <SunIcon className="size-[1.15rem]" />}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
