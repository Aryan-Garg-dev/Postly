"use client";

import { SparklesIcon } from "lucide-react";
import { motion } from "motion/react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { AskChat } from "./ask-chat";

/** Floating "Ask" button on post pages that opens the chat in a side sheet. */
export function AskLauncher({ postTitle }: { postTitle: string }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <motion.button
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 1, type: "spring", stiffness: 260, damping: 18 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          className="fixed bottom-6 right-6 z-30 flex items-center gap-2 rounded-full bg-foreground px-4 py-3 text-sm font-medium text-background shadow-lg"
          aria-label="Ask this blog"
        >
          <SparklesIcon className="size-4" /> Ask the blog
        </motion.button>
      </SheetTrigger>
      <SheetContent side="right" className="flex w-full flex-col gap-0 p-5 sm:max-w-md">
        <SheetTitle className="font-serif text-xl">Ask the blog</SheetTitle>
        <SheetDescription className="text-xs">Reading “{postTitle}”. Ask about it or anything else on Postly.</SheetDescription>
        <div className="mt-4 min-h-0 flex-1"><AskChat compact /></div>
      </SheetContent>
    </Sheet>
  );
}
