import type { Metadata } from "next";
import { getCategories, getFaqs, getPosts, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return pageMetadata({ title: `Contact ${s.brand.name}, Karachi`, description: `Contact ${s.brand.name} customer care: call ${s.contact.phones.join(" or ")} or email ${s.contact.email}. Address, map and contact form for our Karachi office.`, path: "/contact", siteName: s.brand.name });
}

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
      <TemplateSections sections={sections} ctx={{ settings, categories, products, posts, faqs, testimonials, fallbackHeading: `Contact ${settings.brand.name}, Karachi` }} />
    </div>
  );
}
