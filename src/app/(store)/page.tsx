import { getCategories, getFaqs, getHeroSlides, getPosts, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";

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
      <h1 className="sr-only">{settings.brand.tagline || settings.brand.name}</h1>
      <TemplateSections sections={sections} ctx={{ settings, categories, products, posts, faqs, testimonials, slides }} />
    </>
  );
}
