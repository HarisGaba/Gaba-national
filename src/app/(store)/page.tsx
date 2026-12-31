import type { Metadata } from "next";
import { getCategories, getFaqs, getHeroSlides, getPosts, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";
import { pageMetadata, siteKeywords } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const [s, categories] = await Promise.all([getSettings(), getCategories()]);
  return pageMetadata({
    title: s.seo.title,
    absoluteTitle: true,
    description: s.seo.description,
    path: "/",
    siteName: s.brand.name,
    keywords: siteKeywords(s.brand.name, categories),
  });
}

/** Homepage: the "Home Page" sections from /admin → Page Builder, in their saved order. */
export default async function HomePage() {
  const [settings, sections, slides, categories, products, posts, faqs, testimonials] = await Promise.all([
    getSettings(),
    getSections("home"),
    getHeroSlides(),
    getCategories(),
    getProducts(),
    getPosts(),
    getFaqs(),
    getTestimonials(),
  ]);
  return (
    <>
      <h1 className="sr-only">{[settings.brand.name, settings.brand.tagline].filter(Boolean).join(": ")}</h1>
      <TemplateSections sections={sections} ctx={{ settings, categories, products, posts, faqs, testimonials, slides }} />
    </>
  );
}
