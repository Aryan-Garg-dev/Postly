"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { PencilIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { buttonVariants, Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { errorMessage } from "@/lib/format";

export function AuthorActions({ postId, authorId, slug }: { postId: Id<"posts">; authorId: string; slug: string }) {
  const me = useQuery(api.auth.getCurrentUser);
  const deletePost = useMutation(api.posts.deletePost);
  const router = useRouter();
  if (!me || me._id !== authorId) return null;

  const onDelete = async () => {
    try {
      await deletePost({ postId });
      toast.success("Post deleted");
      router.replace("/drafts");
    } catch (e) {
      toast.error(errorMessage(e, "Couldn't delete the post"));
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Link href={`/blog/${slug}/edit`} className={buttonVariants({ variant: "outline", size: "sm" })}><PencilIcon />Edit</Link>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 hover:text-destructive"><Trash2Icon />Delete</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this post?</AlertDialogTitle>
            <AlertDialogDescription>This permanently removes the post, its comments, votes and audio. This can&apos;t be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={onDelete} className="bg-destructive text-white hover:bg-destructive/90">Delete post</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
