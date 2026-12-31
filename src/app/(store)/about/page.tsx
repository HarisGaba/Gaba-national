import type { Metadata } from "next";
import { getCategories, getFaqs, getPosts, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return pageMetadata({ title: `About ${s.brand.name}`, description: s.footer.about, path: "/about", siteName: s.brand.name });
}

/** /about: the "About Us Page" sections from /admin → Page Builder. */
export default async function AboutPage() {
  const [settings, sections, categories, products, posts, faqs, testimonials] = await Promise.all([
    getSettings(),
    getSections("about"),
    getCategories(),
    getProducts(),
    getPosts(),
    getFaqs(),
    getTestimonials(),
  ]);
  return (
    <div className="pb-8">
      <TemplateSections sections={sections} ctx={{ settings, categories, products, posts, faqs, testimonials, fallbackHeading: `About ${settings.brand.name}` }} />
    </div>
  );
}
