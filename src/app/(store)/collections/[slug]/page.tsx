import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categoryFamily, getCategories, getFaqs, getProducts, getSections, getSettings, getTestimonials, inCategory } from "@/lib/content";
import { categoryImage } from "@/components/home/Sections";
import { JsonLd } from "@/components/ui/JsonLd";
import { categoryDescription, categoryTitle, collectionJsonLd, pageMetadata, siteKeywords } from "@/lib/seo";
import { TemplateSections } from "@/components/templates/TemplateSections";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const [{ slug }, { q }, s, products, categories] = await Promise.all([params, searchParams, getSettings(), getProducts(), getCategories()]);
  const c = categories.find((x) => x.slug === slug);
  if (!c) return {};
  const items = inCategory(products, c.slug, categories);
  const image = categoryImage(c, products, categoryFamily(c.slug, categories));
  return pageMetadata({
    title: categoryTitle(c),
    description: categoryDescription(c, items.length),
    path: `/collections/${c.slug}`,
    siteName: s.brand.name,
    keywords: siteKeywords(s.brand.name, [c, ...categories.filter((x) => x.parent === c.slug)]),
    images: image ? [{ url: image, alt: `Gaba National ${c.name}` }] : undefined,
    noindex: Boolean(q) || !items.length, // no thin or search pages in Google
  });
}

/** Every category page uses the global "Category / Collection Page" template from /admin → Page Builder. */
export default async function CollectionPage({ params, searchParams }: Props) {
  const [{ slug }, sp, categories, products, settings, sections, faqs, testimonials] = await Promise.all([
    params,
    searchParams,
    getCategories(),
    getProducts(),
    getSettings(),
    getSections("collection"),
    getFaqs(),
    getTestimonials(),
  ]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  return (
    <div className="pb-8">
      <JsonLd data={collectionJsonLd(category.name, `/collections/${category.slug}`, inCategory(products, category.slug, categories))} />
      <TemplateSections sections={sections} ctx={{ settings, categories, products, category, faqs, testimonials, searchParams: sp }} />
    </div>
  );
}
