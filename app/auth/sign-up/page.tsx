"use client";

import { passwordStrength, signupSchema } from "@/app/schemas/auth";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { GoogleButton, OrDivider } from "@/components/auth/google-button";
import { InboxNotice } from "@/components/auth/auth-shared";
import { authClient } from "@/lib/auth-client";
import { safeNext } from "@/lib/safe-next";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type z from "zod";

const STRENGTH = ["Too weak", "Weak", "Fair", "Good", "Strong"];

export default function Page() {
  return (
    <Suspense>
      <SignUpForm />
    </Suspense>
  );
}

function SignUpForm() {
  const next = safeNext(useSearchParams().get("next"));
  const [isPending, startTransition] = useTransition();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(signupSchema), defaultValues: { name: "", email: "", password: "" } });
  const password = useWatch({ control: form.control, name: "password" });
  const strength = passwordStrength(password);

  const onSubmit = (values: z.infer<typeof signupSchema>) => {
    setFormError(null);
    startTransition(async () => {
      const { error } = await authClient.signUp.email({ ...values, callbackURL: `/auth/verified?next=${encodeURIComponent(next)}` });
      // Identical outcome for new and already-registered emails (the server sends
      // the owner a notice instead). Only throttling is surfaced.
      if (error?.status === 429) {
        setFormError("Too many attempts. Please wait a few minutes and try again.");
        return;
      }
      if (error && error.status !== 422 && error.status !== 400) {
        setFormError("We couldn't create your account right now. Please try again.");
        return;
      }
      setSentTo(values.email);
    });
  };

  if (sentTo) {
    return (
      <InboxNotice email={sentTo} title="Check your inbox">
        <p className="mt-4 text-sm text-muted-foreground">Click the link in the email to verify your address and you&apos;ll be signed in.</p>
        <div className="mt-8 flex flex-col gap-2">
          <Button variant="outline" onClick={() => { setSentTo(null); form.reset(); }}>Use a different email</Button>
          <Link href="/auth/login" className="text-sm text-primary hover:underline">Back to sign in</Link>
        </div>
      </InboxNotice>
    );
  }

  return (
    <div>
      <h1 className="text-4xl font-semibold">Start writing</h1>
      <p className="mt-2 text-muted-foreground">Create your free Postly account.</p>
      <div className="mt-8">
        <GoogleButton next={next} label="Sign up with Google" />
        <OrDivider />
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup className="gap-y-4">
            <Controller name="name" control={form.control} render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="name">Name</FieldLabel>
                <Input id="name" autoComplete="name" aria-invalid={fieldState.invalid} placeholder="Ada Lovelace" {...field} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )} />
            <Controller name="email" control={form.control} render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input id="email" type="email" autoComplete="email" aria-invalid={fieldState.invalid} placeholder="you@example.com" {...field} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )} />
            <Controller name="password" control={form.control} render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input id="password" type="password" autoComplete="new-password" aria-invalid={fieldState.invalid} placeholder="At least 8 characters" {...field} />
                {password && (
                  <div className="flex items-center gap-2" aria-live="polite">
                    <div className="flex flex-1 gap-1">
                      {[0, 1, 2, 3].map((i) => (
                        <span key={i} className={cn("h-1 flex-1 rounded-full bg-muted transition-colors duration-300",
                          i < strength && (strength <= 1 ? "bg-destructive" : strength === 2 ? "bg-chart-4" : "bg-primary"))} />
                      ))}
                    </div>
                    <span className="w-16 text-right text-xs text-muted-foreground">{STRENGTH[strength]}</span>
                  </div>
                )}
                {fieldState.invalid ? <FieldError errors={[fieldState.error]} /> : <FieldDescription>Longer is stronger. A short phrase works well.</FieldDescription>}
              </Field>
            )} />
            {formError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formError}</p>}
            <Button className="h-11" disabled={isPending}>
              {isPending ? <><Loader2Icon className="size-4 animate-spin" />Creating account…</> : "Create account"}
            </Button>
          </FieldGroup>
        </form>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account? <Link href="/auth/login" className="font-medium text-primary hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
