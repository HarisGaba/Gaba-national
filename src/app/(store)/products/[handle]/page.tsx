import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, getFaqs, getProduct, getAllSections, getProducts, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ViewContent } from "@/components/product/ViewContent";
import { JsonLd } from "@/components/ui/JsonLd";
import { pageMetadata, productDescription, productJsonLd, productKeywords, productTitle } from "@/lib/seo";

type Props = { params: Promise<{ handle: string }> };

/** Product pages are built ahead of time; products added later are built on their first visit. */
export async function generateStaticParams() {
  return (await getProducts()).map((p) => ({ handle: p.handle }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ handle }, s, categories] = await Promise.all([params, getSettings(), getCategories()]);
  const p = await getProduct(handle);
  if (!p) return {};
  return pageMetadata({
    title: productTitle(p),
    description: productDescription(p),
    path: `/products/${p.handle}`,
    siteName: s.brand.name,
    keywords: productKeywords(p, categories),
    images: p.images.slice(0, 4).map((i) => ({ url: i.src, alt: i.alt || p.title })),
  });
}

export default async function ProductPage({ params }: Props) {
  const { handle } = await params;
  const [product, categories, products, settings, sections, faqs, testimonials] = await Promise.all([
    getProduct(handle),
    getCategories(),
    getProducts(),
    getSettings(),
    getAllSections("product"),
    getFaqs(),
    getTestimonials(),
  ]);
  if (!product) notFound();
  // A product with its own banner shows it even when the template banner is hidden.
  const visible = sections.filter((s) => s.enabled || (s.type === "product_banner" && product.overrides?.banner));

  const primary = categories.find((c) => product.categories.includes(c.slug) && c.group === "main") ?? categories.find((c) => product.categories.includes(c.slug));
  return (
    <div className="pb-8">
      <JsonLd data={productJsonLd(product, primary?.name)} />
      <ViewContent id={product.model || product.id} name={product.title} price={product.price} category={primary?.name} />
      <div className="container-page pt-8">
        <Breadcrumbs items={[...(primary ? [{ label: primary.name, href: `/collections/${primary.slug}` }] : []), { label: product.model || product.title }]} />
      </div>
      {/* Global "Product Detail Page" template from /admin → Page Builder (same layout for every product). */}
      <TemplateSections sections={visible} ctx={{ settings, categories, products, product, faqs, testimonials }} />
    </div>
  );
}
