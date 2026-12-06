"use client";

import { forgotPasswordSchema } from "@/app/schemas/auth";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InboxNotice } from "@/components/auth/auth-shared";
import { authClient } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";

export default function Page() {
  const [isPending, startTransition] = useTransition();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: "" } });

  const onSubmit = ({ email }: { email: string }) => {
    setFormError(null);
    startTransition(async () => {
      const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/auth/reset-password" });
      if (error?.status === 429) return setFormError("Too many requests. Please wait a few minutes.");
      // Same message whether or not the account exists.
      setSentTo(email);
    });
  };

  if (sentTo) {
    return (
      <InboxNotice email={sentTo} title="Check your inbox">
        <p className="mt-4 text-sm text-muted-foreground">If there&apos;s an account for this email, the reset link expires in 1 hour.</p>
        <Link href="/auth/login" className="mt-8 inline-block text-sm text-primary hover:underline">Back to sign in</Link>
      </InboxNotice>
    );
  }

  return (
    <div>
      <h1 className="text-4xl font-semibold">Reset password</h1>
      <p className="mt-2 text-muted-foreground">Enter your email and we&apos;ll send you a reset link.</p>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-8">
        <FieldGroup className="gap-y-4">
          <Controller name="email" control={form.control} render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="email">Email</FieldLabel>
              <Input id="email" type="email" autoComplete="email" aria-invalid={fieldState.invalid} placeholder="you@example.com" {...field} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )} />
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
          <Button className="h-11" disabled={isPending}>{isPending ? <><Loader2Icon className="size-4 animate-spin" />Sending…</> : "Send reset link"}</Button>
        </FieldGroup>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground"><Link href="/auth/login" className="text-primary hover:underline">Back to sign in</Link></p>
    </div>
  );
}
