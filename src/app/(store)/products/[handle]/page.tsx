import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCategories, getFaqs, getProduct, getAllSections, getProducts, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ViewContent } from "@/components/product/ViewContent";
import { absolute, productDescription, productTitle } from "@/lib/seo";

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).handle);
  if (!p) return {};
  const title = productTitle(p);
  const description = productDescription(p);
  const url = absolute(`/products/${p.handle}`);
  const images = p.images.slice(0, 4).map((i) => ({ url: absolute(i.src), alt: i.alt || p.title }));
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", url, title, description, images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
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
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    sku: product.model ?? undefined,
    mpn: product.model ?? undefined,
    brand: { "@type": "Brand", name: settings.brand.name },
    image: product.images.map((i) => absolute(i.src)),
    description: productDescription(product),
    category: primary?.name,
    url: absolute(`/products/${product.handle}`),
    offers: {
      "@type": "Offer",
      url: absolute(`/products/${product.handle}`),
      priceCurrency: "PKR",
      price: product.price,
      itemCondition: "https://schema.org/NewCondition",
      availability: product.available ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: settings.brand.name },
    },
  };

  return (
    <div className="pb-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ViewContent id={product.model || product.id} name={product.title} price={product.price} category={primary?.name} />
      <div className="container-page pt-8">
        <Breadcrumbs items={[...(primary ? [{ label: primary.name, href: `/collections/${primary.slug}` }] : []), { label: product.model || product.title }]} />
      </div>
      {/* Global "Product Detail Page" template from /admin → Page Builder (same layout for every product). */}
      <TemplateSections sections={visible} ctx={{ settings, categories, products, product, faqs, testimonials }} />
    </div>
  );
}
