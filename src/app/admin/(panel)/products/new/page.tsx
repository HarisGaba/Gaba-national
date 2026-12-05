import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { ProductForm } from "@/components/admin/ProductForm";
import { blankProduct } from "@/lib/product-defaults";

export const metadata = { title: "Add product" };

export default async function Page() {
  await requirePage("products");
  const categories = (await store.list("categories")).sort((a, b) => a.order - b.order);
  return <ProductForm initial={blankProduct()} categories={categories} />;
}
