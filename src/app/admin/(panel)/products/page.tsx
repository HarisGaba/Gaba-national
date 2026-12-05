import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { ProductsTable } from "@/components/admin/ProductsTable";

export const metadata = { title: "Products" };

export default async function Page() {
  await requirePage("products");
  const [products, categories] = await Promise.all([store.list("products"), store.list("categories")]);
  return <ProductsTable initial={products} categories={categories.sort((a, b) => a.order - b.order)} />;
}
