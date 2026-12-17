import { requirePage } from "@/lib/admin-session";
import { notFound } from "next/navigation";
import { store } from "@/lib/store";
import { ProductForm } from "@/components/admin/ProductForm";

export const metadata = { title: "Edit product" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requirePage("products");
  const id = decodeURIComponent((await params).id);
  const [product, categories, settings] = await Promise.all([store.get("products", id), store.list("categories"), store.getSettings()]);
  if (!product) notFound();
  return <ProductForm key={product.id} initial={product} categories={categories.sort((a, b) => a.order - b.order)} brands={settings.brands.map((b) => b.name)} />;
}
