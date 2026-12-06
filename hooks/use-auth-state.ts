"use client";

import { useConvexAuth } from "convex/react";
import { useSyncExternalStore } from "react";

/**
 * useConvexAuth, but reports "loading" until after hydration. The client can know
 * the session on its first render while the server can't, which would otherwise
 * cause hydration mismatches in auth-dependent UI.
 */
export function useAuthState() {
  const auth = useConvexAuth();
  const mounted = useSyncExternalStore(() => () => {}, () => true, () => false);
  return { isLoading: !mounted || auth.isLoading, isAuthenticated: mounted && auth.isAuthenticated };
}
