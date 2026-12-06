"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { authClient } from "@/lib/auth-client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { FileTextIcon, LogOutIcon, PenLineIcon, SparklesIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { initials } from "@/lib/format";

export function UserMenu() {
  const user = useQuery(api.auth.getCurrentUser);
  const router = useRouter();
  if (!user) return null;

  const signOut = async () => {
    const id = toast.loading("Signing out…");
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          toast.success("Signed out", { id });
          router.replace("/");
          router.refresh();
        },
        onError: () => { toast.error("Couldn't sign out. Please try again.", { id }); },
      },
    });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="rounded-full outline-none ring-offset-background transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" aria-label="Account menu">
        <Avatar className="size-9 border">
          {user.image && <AvatarImage src={user.image} alt="" referrerPolicy="no-referrer" />}
          <AvatarFallback className="bg-primary/10 text-primary text-sm font-medium">{initials(user.name)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="truncate font-medium">{user.name}</div>
          <div className="truncate text-xs text-muted-foreground">{user.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><Link href="/create"><PenLineIcon />Write a post</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/drafts"><FileTextIcon />My posts &amp; drafts</Link></DropdownMenuItem>
        <DropdownMenuItem asChild><Link href="/ask"><SparklesIcon />Ask this blog</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={signOut} variant="destructive"><LogOutIcon />Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
