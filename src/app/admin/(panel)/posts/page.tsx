import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { PostsAdmin } from "@/components/admin/managers";

export const metadata = { title: "Blog & Guides" };

export default async function Page() {
  await requirePage("blogs_faqs");
  return <PostsAdmin posts={await store.list("posts")} />;
}
