"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { motion } from "motion/react";
import { BadgeCheckIcon, CircleAlertIcon } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { safeNext } from "@/lib/safe-next";

export default function Page() {
  return <Suspense><Verified /></Suspense>;
}

function Verified() {
  const params = useSearchParams();
  const failed = !!params.get("error");
  const next = safeNext(params.get("next"));
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="text-center">
      <motion.div initial={{ scale: 0.5 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 12 }}
        className={`mx-auto mb-5 flex size-14 items-center justify-center rounded-2xl ${failed ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary"}`}>
        {failed ? <CircleAlertIcon className="size-7" /> : <BadgeCheckIcon className="size-7" />}
      </motion.div>
      <h1 className="text-3xl font-semibold">{failed ? "Link expired" : "You're verified!"}</h1>
      <p className="mt-3 text-muted-foreground">
        {failed ? "This verification link is invalid or has expired. Sign in and we'll send a new one." : "Your email is confirmed and you're signed in. Welcome to Postly."}
      </p>
      <Link href={failed ? "/auth/login" : next} className={buttonVariants({ className: "mt-8" })}>{failed ? "Go to sign in" : "Continue"}</Link>
    </motion.div>
  );
}
