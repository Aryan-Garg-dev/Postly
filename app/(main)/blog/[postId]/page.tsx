import CommentSection from '@/components/web/comment-section';
import PostPresence from '@/components/web/post-presence';
import { buttonVariants } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { api } from '@/convex/_generated/api';
import { Id } from '@/convex/_generated/dataModel';
import { getToken } from '@/lib/auth-server';
import { fetchQuery, preloadQuery } from 'convex/nextjs';
import { ArrowLeftIcon } from 'lucide-react';
import { Metadata } from 'next';
import Image from 'next/image';
import Link from "next/link";

interface PostIdRouteProps {
  params: Promise<{
    postId: Id<"posts">;
  }>
}

export const generateMetadata = async ({ params }: PostIdRouteProps): Promise<Metadata> => {
  const { postId } = await params;

  const post = await fetchQuery(api.posts.getPostById, { postId });

  if (!post) return {
    title: "Post not found"
  }

  return {
    title: post.title,
    description: post.content.length < 100
      ? post.content
      : post.content.substring(0, 100) + '...'
  }
}

export default async function Page({ params }: PostIdRouteProps) {
  const { postId } = await params;

  const token = await getToken();

  const [post, preloadedComments, userId] = await Promise.all([
    fetchQuery(api.posts.getPostById, { postId }),
    preloadQuery(api.comments.getCommentsByPostId, { postId }),
    fetchQuery(api.presence.getUserId, {}, { token })
  ])

  if (!post) {
    return (
      <div>
        <h1 className='text-6xl font-extrabold text-red-500 py-20'>No post found.</h1>
      </div>
    )
  }

  return (
    <div className='max-w-3xl mx-auto py-8 px-4 animate-in fade-in duration-500 relative'>
      <Link className={buttonVariants({ variant: "outline", className: "mb-4" })} href='/blog'>
        <ArrowLeftIcon className='size-4' />
        Back to blog
      </Link>
      <div className='relative w-full h-[400px] mb-8 rounded-xl overflow-hidden shadow-sm'>
        <Image
          src={post.imageURL ?? "https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"}
          alt={post.title}
          fill
          className='object-cover hover:scale-105 transition-transform duration-500'
          priority
        />
      </div>

      <div className='space-y-4 flex flex-col'>
        <h1 className='text-4xl font-bold tracking-tight text-foreground'>
          {post.title}
        </h1>
        <div className='flex items-center justify-between gap-2'>
          <p className='text-sm text-muted-foreground'>Posted on: {new Date(post._creationTime).toLocaleDateString("en-IN")}</p>
          <PostPresence roomId={postId} userId={userId} />
        </div>
      </div>
      <Separator className='my-8' />
      <p className='text-lg leading-relaxed text-foreground/90 whitespace-pre-wrap'>{post.content}</p>
      <Separator className='my-8' />
      <CommentSection preloadedComments={preloadedComments} />
    </div>
  )
}
