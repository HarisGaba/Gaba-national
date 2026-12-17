import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { ProductForm } from "@/components/admin/ProductForm";
import { blankProduct } from "@/lib/product-defaults";

export const metadata = { title: "Add product" };

export default async function Page() {
  await requirePage("products");
  const [categories, settings] = await Promise.all([store.list("categories"), store.getSettings()]);
  return <ProductForm initial={blankProduct()} categories={categories.sort((a, b) => a.order - b.order)} brands={settings.brands.map((b) => b.name)} />;
}
