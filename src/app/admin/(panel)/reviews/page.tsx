import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { ReviewsAdmin } from "@/components/admin/managers";

export const metadata = { title: "Customer reviews" };

export default async function Page() {
  await requirePage("blogs_faqs");
  return <ReviewsAdmin reviews={await store.list("testimonials")} />;
}
