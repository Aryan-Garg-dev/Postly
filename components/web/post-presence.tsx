"use client"

import React from 'react'
import usePresence from "@convex-dev/presence/react";
import { api } from '@/convex/_generated/api';
import { Id } from '@/convex/_generated/dataModel';
import FacePile from "@convex-dev/presence/facepile";

interface IPostPresenceProps {
  roomId: Id<"posts">,
  userId: string
}

export default function PostPresence({ roomId, userId }: IPostPresenceProps) {
  const presenceState = usePresence(api.presence, roomId, userId);

  if (!presenceState || presenceState.length === 0) return null;

  return (
    <div className='flex items-center gap-2'>
      <p className='text-xs uppercase tracking-wide text-muted-foreground'>
        Viewing now
      </p>
      <div className='dark:text-black'>
        <FacePile
          presenceState={presenceState}
        />
      </div>
    </div>
  )
}
