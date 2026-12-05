import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { PageBuilder } from "@/components/admin/PageBuilder";
import { BUILDER_PAGES, type BuilderPage } from "@/lib/page-templates";

export const metadata = { title: "Page Builder" };

type Props = { searchParams: Promise<{ page?: string }> };

export default async function Page({ searchParams }: Props) {
  await requirePage("page_builder");
  const requested = (await searchParams).page;
  const initialPage: BuilderPage = BUILDER_PAGES.includes(requested as BuilderPage) ? (requested as BuilderPage) : "home";
  const [sections, categories, pages, products, posts] = await Promise.all([store.list("sections"), store.list("categories"), store.list("pages"), store.list("products"), store.list("posts")]);
  const live = products.filter((p) => p.status !== "draft");
  return (
    <PageBuilder
      initialPage={initialPage}
      sections={sections}
      categories={categories.sort((a, b) => a.order - b.order)}
      staticPages={pages.sort((a, b) => a.order - b.order)}
      samples={{
        productCount: live.length,
        // Products with a per-product override first, so they're easy to check.
        products: [...live].sort((a, b) => Number(Boolean(b.overrides)) - Number(Boolean(a.overrides))).slice(0, 60).map((p) => ({ handle: p.handle, title: p.title })),
        categories: categories.map((c) => ({ slug: c.slug, name: c.name })),
        posts: posts.filter((p) => p.status === "published" && !p.externalUrl).map((p) => ({ slug: p.slug, title: p.title })),
      }}
    />
  );
}
