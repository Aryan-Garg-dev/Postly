"use client"

import { createBlogAction } from "@/app/actions";
import { postSchema } from "@/app/schemas/blog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "convex/react";
import { Loader2Icon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import z from "zod";

export default function Page() {
  const form = useForm({
    resolver: zodResolver(postSchema),
    defaultValues: {
      title: "",
      content: ""
    }
  });

  const mutation = useMutation(api.posts.createPost);

  const [isPending, startTransition] = useTransition();

  const router = useRouter();

  const onSubmit = ({ title, content, image }: z.infer<typeof postSchema>) => {
    startTransition(async () => {
      const res = await createBlogAction({ title, content, image });
      if (res.error) toast.error(res.error);
      else {
        toast.success("Post created successfully");
        form.reset();
      }
    })
  }

  return (
    <div className="py-12">
      {/* Heading */}
      <div className="text-center mb-12">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Create Post</h1>
        <p className="text-xl text-muted-foreground pt-4">Share your thoughts with the big world</p>
      </div>
      {/* Blog Form */}
      <Card className="w-full max-w-xl mx-auto">
        <CardHeader>
          <CardTitle>Create Blog Article</CardTitle>
          <CardDescription>Create a new blog article</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <FieldGroup className="gap-y-4">
              {/* Image */}
              <Controller name="image" control={form.control} render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel>Image</FieldLabel>
                  <Input
                    type="file"
                    accept="image/*"
                    multiple={false}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      field.onChange(file);
                    }}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )} />
              {/* Title */}
              <Controller name="title" control={form.control} render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel>Title</FieldLabel>
                  <Input
                    aria-invalid={fieldState.invalid}
                    placeholder="super cool title"
                    {...field}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )} />
              {/* Content */}
              <Controller name="content" control={form.control} render={({ field, fieldState }) => (
                <Field>
                  <FieldLabel>Content</FieldLabel>
                  <Textarea
                    aria-invalid={fieldState.invalid}
                    placeholder="super cool blog content"
                    {...field}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )} />
              {/* Submit */}
              <Button disabled={isPending}>{isPending ? (
                <>
                  <Loader2Icon className='size-4 animate-spin' />
                  <span>Loading...</span>
                </>
              ) : "Create Post"}</Button>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
