"use client"

import React from 'react'
import { ConvexBetterAuthProvider } from "@convex-dev/better-auth/react"
import { ConvexReactClient } from "convex/react"
import { authClient } from '@/lib/auth-client';

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!, {
  expectAuth: true,
});

export default function ConvexClientProvider({ children }: { children: React.ReactNode, initialToken?: string | null }) {
  return (
    <ConvexBetterAuthProvider authClient={authClient} client={convex}>{children}</ConvexBetterAuthProvider>
  )
}
