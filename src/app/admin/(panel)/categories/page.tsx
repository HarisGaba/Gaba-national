import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { CategoriesAdmin } from "@/components/admin/managers";

export const metadata = { title: "Categories" };

export default async function Page() {
  await requirePage("categories");
  return <CategoriesAdmin categories={await store.list("categories")} />;
}
