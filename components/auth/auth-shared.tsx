"use client";

import { motion } from "motion/react";
import { MailCheckIcon } from "lucide-react";

/** Map a Better Auth client error to copy that never reveals whether an account exists. */
export function authErrorMessage(error: { status?: number; code?: string } | null | undefined, fallback: string) {
  if (!error) return fallback;
  if (error.status === 429) return "Too many attempts. Please wait a minute and try again.";
  return fallback;
}

/** "Check your inbox" panel used after sign-up / password reset requests. */
export function InboxNotice({ email, title, children }: { email: string; title: string; children?: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
      <motion.div
        initial={{ y: -8, rotate: -8 }}
        animate={{ y: 0, rotate: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 14 }}
        className="mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary"
      >
        <MailCheckIcon className="size-7" />
      </motion.div>
      <h1 className="text-3xl font-semibold">{title}</h1>
      <p className="mt-3 text-muted-foreground">
        If <span className="font-medium text-foreground">{email}</span> can be used, we&apos;ve sent an email with the next step. It can take a minute to arrive — check spam too.
      </p>
      {children}
    </motion.div>
  );
}
