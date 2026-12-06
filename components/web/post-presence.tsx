"use client";

import usePresence from "@convex-dev/presence/react";
import FacePile from "@convex-dev/presence/facepile";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

export default function PostPresence({ roomId }: { roomId: Id<"posts"> }) {
  const me = useQuery(api.auth.getCurrentUser);
  if (!me) return null;
  return <PresenceInner roomId={roomId} userId={me._id} />;
}

function PresenceInner({ roomId, userId }: { roomId: Id<"posts">; userId: string }) {
  // The server ignores this userId and uses the authenticated one (see convex/presence.ts).
  const presenceState = usePresence(api.presence, roomId, userId);
  if (!presenceState || presenceState.length === 0) return null;
  return (
    <span className="flex items-center gap-2">
      <span className="relative flex size-2"><span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" /><span className="relative inline-flex size-2 rounded-full bg-primary" /></span>
      <span className="text-xs uppercase tracking-wide">Reading now</span>
      <span className="dark:text-black"><FacePile presenceState={presenceState} /></span>
    </span>
  );
}
