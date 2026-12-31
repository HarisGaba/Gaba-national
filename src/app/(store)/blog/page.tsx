import type { Metadata } from "next";
import { getCategories, getFaqs, getPosts, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return pageMetadata({ title: "Home Appliance Guides & Blog", description: `Buying advice, how-to guides and care tips for home appliances from ${s.brand.name}: ovens, cookers, washing machines and more.`, path: "/blog", siteName: s.brand.name });
}

/** /blog: the "Blog Layout" sections from /admin → Page Builder. */
export default async function BlogPage() {
  const [settings, sections, categories, products, posts, faqs, testimonials] = await Promise.all([
    getSettings(),
    getSections("blog"),
    getCategories(),
    getProducts(),
    getPosts(),
    getFaqs(),
    getTestimonials(),
  ]);
  return (
    <div className="pb-8">
      <TemplateSections sections={sections} ctx={{ settings, categories, products, posts, faqs, testimonials, fallbackHeading: "Home Appliance Guides & Blog" }} />
    </div>
  );
}
