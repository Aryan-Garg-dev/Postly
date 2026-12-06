import { buildMetadata } from "@/lib/seo";
import { MyPosts } from "./my-posts";

export const metadata = buildMetadata({ title: "My posts", path: "/drafts", noIndex: true });

export default function Page() {
  return <MyPosts />;
}
