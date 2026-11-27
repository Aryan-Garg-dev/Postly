"use client"

import { signupSchema } from '@/app/schemas/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth-client';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2Icon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Controller, useForm } from "react-hook-form";
import { toast } from 'sonner';
import z from 'zod';

export default function Page() {
  const form = useForm({
    resolver: zodResolver(signupSchema),
    defaultValues: {
      email: "",
      name: "",
      password: ""
    }
  });

  const router = useRouter();

  const [isPending, startTransition] = useTransition();

  const onSubmit = ({ email, name, password }: z.infer<typeof signupSchema>) => {
    startTransition(async () => {
      await authClient.signUp.email({
        email, name, password, fetchOptions: {
          onSuccess: () => {
            form.reset();
            toast.success("Logged in successfully");
            router.replace("/");
            router.refresh();
          },
          onError: (err) => {
            toast.error(err.error.message);
          }
        }
      });
    })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sign up</CardTitle>
        <CardDescription>Create an accound to get started.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup className='gap-y-4'>
            {/* Name */}
            <Controller name={"name"} control={form.control} render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>Full Name</FieldLabel>
                <Input type="text" aria-invalid={fieldState.invalid} placeholder='John Doe' {...field} />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )} />
            {/* Email */}
            <Controller name={"email"} control={form.control} render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>Email</FieldLabel>
                <Input type="email" aria-invalid={fieldState.invalid} placeholder='john@doe.com' {...field} />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )} />
            {/* Password */}
            <Controller name={"password"} control={form.control} render={({ field, fieldState }) => (
              <Field>
                <FieldLabel>Password</FieldLabel>
                <Input type="password" aria-invalid={fieldState.invalid} placeholder='*******' {...field} />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )} />
            <Button disabled={isPending}>{isPending ? (
              <>
                <Loader2Icon className='size-4 animate-spin' />
                <span>Loading...</span>
              </>
            ) : "Sign up"}</Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}
