"use client"

import { loginSchema } from '@/app/schemas/auth';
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
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: ""
    }
  });

  const router = useRouter();

  const [isPending, startTransition] = useTransition();

  const onSubmit = ({ email, password }: z.infer<typeof loginSchema>) => {
    startTransition(async () => {
      await authClient.signIn.email({
        email, password, fetchOptions: {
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
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Login</CardTitle>
        <CardDescription>Login to get started right away.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup className='gap-y-4'>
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
            ) : "Login"}</Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  )
}