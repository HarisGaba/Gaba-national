import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { FaqsAdmin } from "@/components/admin/managers";

export const metadata = { title: "FAQs" };

export default async function Page() {
  await requirePage("blogs_faqs");
  return <FaqsAdmin faqs={await store.list("faqs")} />;
}
