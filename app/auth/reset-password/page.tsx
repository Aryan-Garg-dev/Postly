"use client";

import { resetPasswordSchema } from "@/app/schemas/auth";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { authClient } from "@/lib/auth-client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";

export default function Page() {
  return <Suspense><ResetForm /></Suspense>;
}

function ResetForm() {
  const params = useSearchParams();
  const token = params.get("token");
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm({ resolver: zodResolver(resetPasswordSchema), defaultValues: { password: "", confirm: "" } });

  if (!token || params.get("error")) {
    return (
      <div className="text-center">
        <h1 className="text-3xl font-semibold">Link expired</h1>
        <p className="mt-3 text-muted-foreground">This reset link is invalid or has expired.</p>
        <Link href="/auth/forgot-password" className="mt-6 inline-block text-primary hover:underline">Request a new link</Link>
      </div>
    );
  }

  const onSubmit = ({ password }: { password: string }) => {
    setFormError(null);
    startTransition(async () => {
      const { error } = await authClient.resetPassword({ newPassword: password, token });
      if (error) return setFormError(error.status === 429 ? "Too many attempts. Please wait a minute." : "This reset link is invalid or has expired.");
      toast.success("Password updated. Please sign in.");
      router.replace("/auth/login");
    });
  };

  return (
    <div>
      <h1 className="text-4xl font-semibold">Choose a new password</h1>
      <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="mt-8">
        <FieldGroup className="gap-y-4">
          {(["password", "confirm"] as const).map((name) => (
            <Controller key={name} name={name} control={form.control} render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={name}>{name === "password" ? "New password" : "Confirm password"}</FieldLabel>
                <Input id={name} type="password" autoComplete="new-password" aria-invalid={fieldState.invalid} {...field} />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )} />
          ))}
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
          <Button className="h-11" disabled={isPending}>{isPending ? <><Loader2Icon className="size-4 animate-spin" />Saving…</> : "Update password"}</Button>
        </FieldGroup>
      </form>
    </div>
  );
}
