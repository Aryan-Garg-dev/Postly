"use client";

import { loginSchema } from "@/app/schemas/auth";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { GoogleButton, OrDivider } from "@/components/auth/google-button";
import { authErrorMessage } from "@/components/auth/auth-shared";
import { authClient } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon, MailWarningIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import type z from "zod";
import { safeNext } from "@/lib/safe-next";

export default function Page() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(params.get("error") === "oauth" ? "Google sign-in didn't complete. Please try again." : null);
  const [unverified, setUnverified] = useState(false);
  const form = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  const onSubmit = ({ email, password }: z.infer<typeof loginSchema>) => {
    setFormError(null);
    setUnverified(false);
    startTransition(async () => {
      const { error } = await authClient.signIn.email({ email, password, callbackURL: next });
      if (!error) {
        toast.success("Welcome back!");
        router.replace(next);
        router.refresh();
        return;
      }
      // Only reachable with the correct password, so it reveals nothing to a guesser.
      if (error.status === 403) {
        setUnverified(true);
        return;
      }
      setFormError(authErrorMessage(error, "Invalid email or password."));
      form.resetField("password");
    });
  };

  return (
    <div>
      <h1 className="text-4xl font-semibold">Welcome back</h1>
      <p className="mt-2 text-muted-foreground">Sign in to write, vote and join the discussion.</p>

      <div className="mt-8">
        <GoogleButton next={next} />
        <OrDivider />
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup className="gap-y-4">
            <Controller name="email" control={form.control} render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input id="email" type="email" autoComplete="email" aria-invalid={fieldState.invalid} placeholder="you@example.com" {...field} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )} />
            <Controller name="password" control={form.control} render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <Link href="/auth/forgot-password" className="text-sm text-primary hover:underline">Forgot password?</Link>
                </div>
                <Input id="password" type="password" autoComplete="current-password" aria-invalid={fieldState.invalid} placeholder="••••••••" {...field} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )} />

            {formError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">{formError}</p>}
            {unverified && (
              <div role="status" className="flex gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-sm">
                <MailWarningIcon className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>Please verify your email first. We&apos;ve sent you a fresh verification link.</span>
              </div>
            )}

            <Button className="h-11" disabled={isPending}>
              {isPending ? <><Loader2Icon className="size-4 animate-spin" />Signing in…</> : "Sign in"}
            </Button>
          </FieldGroup>
        </form>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          New to Postly? <Link href={`/auth/sign-up${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-medium text-primary hover:underline">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
