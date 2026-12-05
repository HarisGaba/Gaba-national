import type { Metadata } from "next";
import { getCategories, getFaqs, getPosts, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";

export const metadata: Metadata = { title: "Contact us" };

/** /contact: the "Contact Us Page" sections (details, form, Karachi map…) from /admin → Page Builder. */
export default async function ContactPage() {
  const [settings, sections, categories, products, posts, faqs, testimonials] = await Promise.all([
    getSettings(),
    getSections("contact"),
    getCategories(),
    getProducts(),
    getPosts(),
    getFaqs(),
    getTestimonials(),
  ]);
  return (
    <div className="pb-8">
      <TemplateSections sections={sections} ctx={{ settings, categories, products, posts, faqs, testimonials }} />
    </div>
  );
}
