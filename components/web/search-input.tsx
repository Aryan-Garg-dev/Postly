"use client"

import { Loader2Icon, Search } from 'lucide-react'
import React, { useState } from 'react'
import { Input } from '../ui/input'
import { useQuery } from 'convex/react';
import { api } from '@/convex/_generated/api';
import Link from 'next/link';

export default function SearchInput() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const result = useQuery(
    api.posts.searchPost,
    query.length >= 2 ? {
      limit: 5,
      query
    } : "skip"
  )

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    setOpen(true);
  }

  return (
    <div className='relative w-full max-w-sm z-10'>
      <div className='relative'>
        <Search className='absolute left-2.5 top-2.5 size-4 text-muted-foreground' />
        <Input type="search" placeholder='Search posts...' className='w-full pl-8 bg-background' onChange={handleInputChange} />
      </div>

      {open && query.length >= 2 && (
        <div className='absolute top-full mt-2 rounded-md border bg-popover text-popover-foreground shadow-md ountline-none animate-in fade-in-0 zoom-in-95'>
          {result === undefined ? (
            <div className='flex items-center justify-center p-4 text-sm text-muted-foreground'>
              <Loader2Icon className='mr-2 size-4 animate-spin' />
              Searching...
            </div>
          ) : result.length === 0 ? (
            <p className='p-4 text-sm text-muted-foreground text-center'>No results found!</p>
          ) : (
            <div className='py-1'>
              {result.map(post => (
                <Link href={`/blog/${post._id}`} key={post._id} className='flex flex-col px-4 py-2 text-sm hover:bg-accent hover:text-accent-foreground cursor-pointer' onClick={() => setOpen(false)}>
                  <p className='font-medium truncate'>{post.title}</p>
                  <p className='text-xs text-muted-foreground pt-1'>{post.content.length <= 60 ? post.content : post.content.slice(0, 60) + '...'}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
