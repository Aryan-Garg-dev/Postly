import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { api } from '@/convex/_generated/api';
import { fetchQuery } from 'convex/nextjs';
import { Metadata } from 'next';
import { cacheLife, cacheTag } from 'next/cache';
import Image from 'next/image';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';

export const metadata: Metadata = {
  title: "Blogs | NextPro",
  description: "Read out latest articles and insights.",
  category: "Web Development",
  authors: [{ name: "Aryan Garg" }]
}

export default function Page() {
  return (
    <div className='py-12'>
      <div className='text-center pb-12'>
        <h1 className='text-4xl font-extrabold tracking-tight sm:text-5xl'>Our Blog</h1>
        <p className='pt-4 ax-w-2xl mx-auto text-xl text-muted-foreground'>Insights, thoughts, and trends from our team.</p>
      </div>
      <BlogList />
    </div>
  )
}

const BlogList = () => (
  // <Suspense fallback={<BlogListSkeleton />}>
  <BlogListSuspense />
  // </Suspense>
)

const BlogListSkeleton = () => {
  return (
    <div className='grid gap-6 md:grid-cols-2 lg:grid-cols-3 justify-items-center'>
      {Array.from({ length: 6 }).map((_, idx) => (
        <Card key={idx} className='w-full max-w-md pt-0'>
          <div className='relative h-48 w-full overflow-hidden'>
            <Skeleton className='h-full w-full rounded-none rounded-t-lg' />
          </div>
          <CardContent className='flex-1 flex flex-col gap-y-2'>
            <Skeleton className='h-6 w-5/6 my-0.5' />
            <Skeleton className='h-4 w-full' />
            <Skeleton className='h-4 w-full' />
            <Skeleton className='h-4 w-1/2' />
          </CardContent>
          <CardFooter>
            <Skeleton className={'h-8 w-full rounded-lg'} />
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}

const BlogListSuspense = async () => {
  "use cache";
  cacheLife("days");
  cacheTag("blogs")

  const data = await fetchQuery(api.posts.getPosts);

  return (
    <div className='grid gap-6 md:grid-cols-2 lg:grid-cols-3 justify-items-center'>
      {data?.map(post => (
        <Card key={post._id} className='w-full max-w-md pt-0'>
          <div className='relative h-48 w-full overflow-hidden'>
            <Image
              alt={"blog"}
              src={post.imageURL ?? "https://images.unsplash.com/photo-1499750310107-5fef28a66643?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D"}
              fill
              className='rounded-t-lg object-cover'
            />
          </div>
          <CardContent className='flex-1'>
            <Link href={`/blog/${post._id}`}>
              <h1 className='text-2xl font-bold hover:text-primary'>{post.title}</h1>
            </Link>
            <p className='text-muted-foreground line-clamp-3'>{post.content}</p>
          </CardContent>
          <CardFooter>
            <Link href={`/blog/${post._id}`} className={buttonVariants({ variant: "default", className: 'w-full' })}>Read More</Link>
          </CardFooter>
        </Card>
      ))}
    </div>
  )
}
