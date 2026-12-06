import { PostForm } from "@/components/post-editor/post-form";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({ title: "Write a post", path: "/create", noIndex: true });

export default function Page() {
  return <PostForm />;
}
