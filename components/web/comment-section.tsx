"use client"

import { Card, CardContent, CardHeader } from '../ui/card'
import { Loader2Icon, MessageSquare } from 'lucide-react'
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { commentSchema } from '@/app/schemas/comments';
import { Field, FieldError, FieldLabel } from '../ui/field';
import { Textarea } from '../ui/textarea';
import { Button } from '../ui/button';
import { useParams } from 'next/navigation';
import { Id } from '@/convex/_generated/dataModel';
import { Preloaded, useMutation, usePreloadedQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import z from 'zod';
import { toast } from 'sonner';
import { useTransition } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '../ui/avatar';
import { Separator } from '../ui/separator';

interface ICommentSectionProps {
  preloadedComments: Preloaded<typeof api.comments.getCommentsByPostId>
}

export default function CommentSection({ preloadedComments }: ICommentSectionProps) {
  const { postId } = useParams<{ postId: Id<"posts"> }>();

  const createComment = useMutation(api.comments.createComment);

  const comments = usePreloadedQuery(preloadedComments);

  const form = useForm({
    resolver: zodResolver(commentSchema),
    defaultValues: {
      content: "",
    }
  });

  const [isPending, startTransition] = useTransition();

  const onSubmit = ({ content }: z.infer<typeof commentSchema>) => {
    startTransition(async () => {
      try {
        await createComment({ content: content.trim(), postId });
        form.reset();
        toast.success("Comment posted")
      } catch {
        toast.error("Failed to create comment")
      }
    })
  }

  return (
    <Card>
      <CardHeader className='flex flex-row items-center gap-2 border-b'>
        <MessageSquare className='size-5' />
        <h2 className='text-xl font-bold'>{comments?.length ?? 0} Comments</h2>
      </CardHeader>
      <CardContent className='space-y-8'>
        <form className='space-y-4' onSubmit={form.handleSubmit(onSubmit)}>
          <Controller name="content" control={form.control} render={({ field, fieldState }) => (
            <Field>
              <FieldLabel>Content</FieldLabel>
              <Textarea
                aria-invalid={fieldState.invalid}
                placeholder="Share your thoughts..."
                {...field}
              />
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
          ) : "Comment"}</Button>
        </form>

        {comments === undefined && (<p>Loading....</p>)}

        {!!comments && comments.length > 0 && (
          <>
            <Separator />
            <section className='space-y-6'>
              {comments.map(comment => (
                <div key={comment._id} className='flex gap-4'>
                  <Avatar className='size-10 shrink-0'>
                    <AvatarImage src={`https://avatar.vercel.sh/${comment.authorName}.svg?text=${comment.authorName.slice(0, 2).toUpperCase()}`} alt={comment.authorName} />
                    <AvatarFallback>{comment.authorName.slice(0, 2).toUpperCase()}</AvatarFallback>
                    <div className='flex-1'></div>
                  </Avatar>
                  <div className='flex-1 space-y-1'>
                    <div className='flex items-center justify-between'>
                      <p className='font-semibold text-sm'>{comment.authorName}</p>
                      <p className='text-muted-foreground text-xs'>{new Date(comment._creationTime).toLocaleDateString("en-IN")}</p>
                    </div>
                    <p className='text-sm text-foreground/90 whitespace-pre-wrap leading-relaxed'>{comment.content}</p>
                  </div>
                </div>
              ))}
            </section>
          </>
        )}
      </CardContent>
    </Card>
  )
}
