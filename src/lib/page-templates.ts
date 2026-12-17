import { PAGE_KEYS, type PageKey, type SectionType } from "@/types/catalog";

/** Entries of the Page Builder's page selector: every page/template plus the policy pages. */
export type BuilderPage = PageKey | "policies";
export const BUILDER_PAGES: BuilderPage[] = [...PAGE_KEYS, "policies"];

/** Section types usable on any page. */
const COMMON: SectionType[] = ["page_hero", "content", "image_text", "banner", "usps", "brands", "faqs", "newsletter", "products", "reviews", "community"];

export interface PageTemplateInfo {
  label: string;
  /** Shown under the selector */
  description: string;
  /** Section types offered in "Add section" for this page */
  types: SectionType[];
  /** True for templates applied to many pages (every product, every category…) */
  global?: boolean;
}

export const PAGE_TEMPLATES: Record<PageKey, PageTemplateInfo> = {
  home: {
    label: "Home Page",
    description: "The storefront homepage, top to bottom.",
    types: ["hero", "category_cards", "category_strip", "rich_text", "guides", ...COMMON],
  },
  product: {
    label: "Product Detail Page (Template)",
    description: "One layout for ALL products. Per-product badge, banner and warranty text are set in Products.",
    types: ["product_main", "trust_badges", "warranty", "specs", "description", "product_banner", "related_products", ...COMMON],
    global: true,
  },
  collection: {
    label: "Category / Collection Page",
    description: "One layout for every category page.",
    types: ["collection_header", "collection_products", ...COMMON],
    global: true,
  },
  about: {
    label: "About Us Page",
    description: "Served at /about.",
    types: [...COMMON],
  },
  contact: {
    label: "Contact Us Page",
    description: "Served at /contact: address, phone, map and the contact form.",
    types: ["contact_details", "contact_form", "map", ...COMMON],
  },
  blog: {
    label: "Blog Layout",
    description: "The /blog listing page.",
    types: ["blog_list", ...COMMON],
  },
  blog_post: {
    label: "Blog Post Template",
    description: "One layout for every blog post.",
    types: ["post_header", "post_body", "related_posts", ...COMMON],
    global: true,
  },
};

export const SECTION_INFO: Record<SectionType, { label: string; icon: string; help: string; editAt?: { href: string; label: string } }> = {
  hero: { label: "Hero banner", icon: "image", help: "The homepage carousel.", editAt: { href: "/admin/hero", label: "Edit slides in Hero & Promo Bar" } },
  usps: { label: "Service highlights", icon: "truck", help: "Delivery / warranty / support strip.", editAt: { href: "/admin/settings", label: "Edit the items in Site & Checkout" } },
  category_cards: { label: "Popular categories (big cards)", icon: "grid", help: "Large portrait category cards." },
  category_strip: { label: "Category strip (small)", icon: "layers", help: "Small category image tiles." },
  products: { label: "Products row", icon: "box", help: "Best sellers, featured, new arrivals, on sale, or one category." },
  banner: { label: "Promo banner", icon: "tag", help: "A full-width clickable image." },
  reviews: { label: "Customer reviews", icon: "star", help: "Review cards. Hidden until you add reviews.", editAt: { href: "/admin/reviews", label: "Manage reviews" } },
  community: { label: "Community / social strip", icon: "user", help: "Customer photos & videos plus your social links." },
  rich_text: { label: "Text block (simple)", icon: "book", help: "A short paragraph." },
  guides: { label: "Guides & blog", icon: "book", help: "Latest blog posts." },
  faqs: { label: "FAQs", icon: "help", help: "The FAQ accordion.", editAt: { href: "/admin/faqs", label: "Edit questions" } },
  newsletter: { label: "Newsletter", icon: "mail", help: "Email sign-up band." },
  brands: { label: "Top brands", icon: "award", help: "Logos/wordmarks of the brands you sell, each linking to its brand page.", editAt: { href: "/admin/settings#brands", label: "Edit brands in Site & Checkout" } },
  page_hero: { label: "Page header", icon: "image", help: "Big title, subtitle and optional background image." },
  content: { label: "Rich content", icon: "edit", help: "Headings, paragraphs, lists, images, callouts and buttons." },
  image_text: { label: "Image with text", icon: "image", help: "An image beside a block of text." },
  product_main: { label: "Gallery & buy box", icon: "box", help: "Images, title, price, options and Add to cart." },
  trust_badges: { label: "Trust badges", icon: "shield", help: "Delivery, warranty and support promises beside the product." },
  warranty: { label: "Warranty callout", icon: "shield", help: "Warranty message; can be replaced per product." },
  specs: { label: "Specifications table", icon: "grid", help: "The product's specs." },
  description: { label: "Description", icon: "book", help: "The product description." },
  product_banner: { label: "Promotional banner", icon: "tag", help: "A banner on every product page; a product can have its own instead." },
  related_products: { label: "Related products", icon: "box", help: "Products from the same category." },
  collection_header: { label: "Category header", icon: "layers", help: "Category name, description, image and sub-categories." },
  collection_products: { label: "Product grid & filters", icon: "grid", help: "Search, tabs, sorting and the product grid." },
  contact_details: { label: "Contact details", icon: "phone", help: "Phones, email, WhatsApp and address from Site settings." },
  contact_form: { label: "Contact form", icon: "mail", help: "Messages arrive in Admin → Messages." },
  map: { label: "Map", icon: "pin", help: "Google Map of the store address." },
  blog_list: { label: "Blog post grid", icon: "book", help: "All published posts." },
  post_header: { label: "Post header", icon: "book", help: "Title, date and cover image." },
  post_body: { label: "Post content", icon: "edit", help: "The article itself." },
  related_posts: { label: "More guides", icon: "book", help: "Other recent posts." },
};
