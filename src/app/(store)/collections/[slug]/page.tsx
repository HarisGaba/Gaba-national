import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, getCategory, getFaqs, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await getCategory((await params).slug);
  return c ? { title: `${c.name} Price in Pakistan`, description: c.blurb || `Shop ${c.name} from top brands at the best prices in Pakistan. Sind Radio House, Regal Market Saddar, Karachi.` } : {};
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
      <TemplateSections sections={sections} ctx={{ settings, categories, products, category, faqs, testimonials, searchParams: sp }} />
    </div>
  );
}
