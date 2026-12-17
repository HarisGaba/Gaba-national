/**
 * Content model for the Sind Radio House storefront.
 * Every entity is stored by the ContentStore (src/lib/store) and edited in /admin.
 * The JSON files in /data are the default backing store.
 */

export const CATEGORY_ICONS = [
  "fridge", "freezer", "laundry", "ac", "dispenser", "household", "kitchen", "fryer",
  "blender", "iron", "oven", "beater", "heater", "vacuum", "cooker", "sale",
  "solar", "fan", "inverter", "battery", "tv", "plug",
] as const;
export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

export interface Category {
  id: string;
  /** URL slug: /collections/[slug] */
  slug: string;
  name: string;
  /** "main" = header navigation; "sub" = homepage category strip */
  group: "main" | "sub";
  /** Parent main category slug (sub categories only) */
  parent?: string;
  icon: CategoryIcon;
  image?: string;
  blurb?: string;
  order: number;
}

export interface ProductImage {
  src: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductOption {
  /** e.g. "Color" */
  name: string;
  values: string[];
}

export interface ProductVariant {
  id: string;
  title: string;
  sku: string | null;
  price: number;
  compareAtPrice: number | null;
  available: boolean;
  /** Option values in the same order as Product.options */
  options: string[];
  imageSrc?: string | null;
}

export interface ColorSwatch {
  name: string;
  /** CSS colour, e.g. #1a1a1a */
  hex: string;
}

export interface ProductFlags {
  bestSeller?: boolean;
  featured?: boolean;
  newArrival?: boolean;
}

export interface Product {
  id: string;
  handle: string;
  title: string;
  /** Model code such as GN-8324 or GNS-2512i T3 H.C */
  model: string | null;
  vendor: string;
  productType: string | null;
  /** Category slugs */
  categories: string[];
  /** Selling price in PKR (lowest variant) */
  price: number;
  /** Original price in PKR when on sale */
  compareAtPrice: number | null;
  images: ProductImage[];
  description: string | null;
  specs: ProductSpec[];
  swatches: ColorSwatch[];
  options: ProductOption[];
  variants: ProductVariant[];
  tags: string[];
  available: boolean;
  /** Units on hand. null/undefined = not tracked (only `available` is used). */
  stock?: number | null;
  /** SEO: overrides the <title> / meta description; empty = generated from the product */
  seoTitle?: string;
  seoDescription?: string;
  /** Per-product overrides of the global Product page template */
  overrides?: ProductOverrides;
  flags: ProductFlags;
  status: "active" | "draft";
  createdAt: string | null;
  updatedAt?: string | null;
}

export interface HeroSlide {
  id: string;
  /** Headline. Hidden when the banner image already carries its own text. */
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageDesktop: string;
  imageMobile?: string;
  /** Render title/subtitle/CTA over the image */
  showText: boolean;
  status: "active" | "draft";
  order: number;
}

export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover?: string;
  /** Body in simple Markdown (## headings, - lists, blank-line paragraphs) */
  body: string;
  /** If set, the card links here instead of the local post page */
  externalUrl?: string;
  status: "published" | "draft";
  publishedAt: string;
  order: number;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  status: "published" | "draft";
  order: number;
}

export interface LinkItem {
  label: string;
  href: string;
}

export interface FooterColumn {
  title: string;
  links: LinkItem[];
}

/** A brand the shop sells (shown in the homepage "Top brands" strip and at /brands/<slug>). */
export interface BrandInfo {
  slug: string;
  /** Matches Product.vendor (case-insensitive) */
  name: string;
  /** Optional uploaded logo; without one the name is shown as a styled wordmark */
  logo?: string;
  /** Wordmark colour */
  color: string;
  /** Short line shown on the brand page, e.g. "Inverter ACs, LED TVs, refrigerators" */
  tagline?: string;
}

export interface SiteSettings {
  brand: {
    name: string;
    shortName: string;
    tagline: string;
    logo: string;
    primaryColor: string;
  };
  announcements: string[];
  usps: { title: string; text: string }[];
  contact: {
    address: string;
    phones: string[];
    email: string;
    whatsapp?: string;
    hours?: string;
  };
  socials: { platform: "facebook" | "instagram" | "linkedin" | "youtube" | "tiktok" | "x"; url: string }[];
  footer: {
    about: string;
    columns: FooterColumn[];
    copyright: string;
    paymentBadges: string[];
  };
  newsletter: { title: string; text: string };
  /** Brands sold in the shop, in display order */
  brands: BrandInfo[];
  /** Tall banner shown beside Featured Products on the homepage */
  featureBanner?: { image: string; href: string; alt: string };
  seo: { title: string; description: string };
  checkout: CheckoutSettings;
  tracking: TrackingSettings;
  courier: CourierSettings;
  analytics: AnalyticsSettings;
  /** Legacy: info pages moved to the "pages" collection (/policies/<slug>); kept empty for old data files */
  pages: InfoPage[];
}

export interface TrackingSettings {
  /** Facebook (Meta) Pixel ID; empty = pixel off */
  facebookPixelId: string;
}

export interface CourierSettings {
  leopards: {
    /** "mock" simulates bookings/tracking until real API keys are set */
    mode: "mock" | "live";
    /** Prefer env LEOPARDS_API_KEY / LEOPARDS_API_PASSWORD; these are a fallback */
    apiKey: string;
    apiPassword: string;
    /** API base URL (production or staging) */
    baseUrl: string;
    /** Leopards origin city id, or "self" for the account's default */
    originCity: string;
    shipperName: string;
    shipperPhone: string;
    shipperEmail: string;
    shipperAddress: string;
    /** Public tracking link; {cn} is replaced with the consignment number */
    trackingUrlTemplate: string;
    /** Default parcel weight in grams when booking */
    defaultWeightGrams: number;
  };
}

export interface AnalyticsSettings {
  /** A cart with no activity and no order for this many minutes counts as abandoned */
  abandonAfterMinutes: number;
  /** Days of raw analytics events to keep */
  retentionDays: number;
}

export interface InfoPage {
  slug: string;
  title: string;
  /** Simple Markdown */
  body: string;
}

/* ------------------------------------------------------------------ */
/* Checkout & orders                                                    */
/* ------------------------------------------------------------------ */

export const PAYMENT_METHODS = ["cod", "bank_transfer", "card"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface Coupon {
  code: string;
  type: "percent" | "fixed";
  value: number;
  /** Minimum subtotal in PKR */
  minSubtotal: number;
  active: boolean;
}

export interface CheckoutSettings {
  /** Order numbers look like <prefix>-<year>-0001 */
  orderPrefix: string;
  /** Flat delivery charge in PKR */
  shippingFee: number;
  /** Free delivery when the subtotal reaches this amount (null = never) */
  freeShippingOver: number | null;
  payments: Record<PaymentMethod, { enabled: boolean; label: string; instructions: string }>;
  coupons: Coupon[];
}

export const ORDER_STATUSES = ["pending", "confirmed", "processing", "packed", "dispatched", "delivered", "cancelled", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ITEM_STATUSES = ["pending", "processing", "packed", "dispatched", "delivered", "cancelled", "returned"] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const PAYMENT_STATUSES = ["unpaid", "paid", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface OrderItem {
  id: string;
  productId: string;
  handle: string;
  title: string;
  model: string | null;
  variantId: string | null;
  variantTitle: string | null;
  image: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  status: ItemStatus;
  courier: string;
  trackingNumber: string;
  updatedAt: string;
}

export interface OrderEvent {
  at: string;
  /** Admin username, or "customer" / "system" */
  by: string;
  message: string;
}

export interface Order {
  id: string;
  /** Human-readable order ID, e.g. GN-2026-0001 */
  number: string;
  /** Secret for the customer's receipt link */
  accessToken: string;
  createdAt: string;
  updatedAt: string;
  customer: {
    name: string;
    phone: string;
    email: string;
    address: string;
    city: string;
    notes: string;
  };
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  courier: string;
  trackingNumber: string;
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  couponCode: string | null;
  total: number;
  adminNotes: string;
  /** First time the order reached each status */
  timeline: Partial<Record<OrderStatus, string>>;
  history: OrderEvent[];
  /** Set once stock has been returned after cancel/refund */
  stockRestored?: boolean;
  /** Courier booking (Leopard Courier) */
  shipment?: Shipment;
  /** Analytics cart id that turned into this order */
  cartId?: string;
}

export const SHIPMENT_STATUSES = ["not_booked", "booked", "in_transit", "out_for_delivery", "delivered", "returned", "cancelled"] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export interface Shipment {
  courier: "Leopard Courier";
  status: ShipmentStatus;
  /** Consignment number (CN) */
  trackingNumber: string;
  weightGrams: number;
  pieces: number;
  codAmount: number;
  destinationCity: string;
  notes: string;
  /** "mock" when booked without real API keys */
  mode: "mock" | "live";
  slipUrl: string | null;
  bookedAt: string | null;
  lastSyncedAt: string | null;
  events: { at: string; status: ShipmentStatus; detail: string }[];
}

/* ------------------------------------------------------------------ */
/* Page builder                                                         */
/* ------------------------------------------------------------------ */

export const SECTION_TYPES = [
  // home & shared
  "hero", "usps", "category_cards", "category_strip", "products", "banner", "reviews", "community", "rich_text", "guides", "faqs", "newsletter", "brands",
  // any page
  "page_hero", "content", "image_text",
  // product template
  "product_main", "trust_badges", "warranty", "specs", "description", "product_banner", "related_products",
  // collection template
  "collection_header", "collection_products",
  // contact
  "contact_details", "contact_form", "map",
  // blog
  "blog_list", "post_header", "post_body", "related_posts",
] as const;

/** Pages whose layout is edited in the Page Builder. Product/collection/blog post are global templates. */
export const PAGE_KEYS = ["home", "product", "collection", "about", "contact", "blog", "blog_post"] as const;
export type PageKey = (typeof PAGE_KEYS)[number];

export interface ProductOverrides {
  /** Extra badge on this product's card and page, e.g. "Ramadan offer" */
  badge?: string;
  /** Replaces the template's promotional banner on this product only */
  banner?: { image: string; href: string; alt: string };
  /** Replaces the template's warranty text on this product only */
  warrantyText?: string;
}

/** One block in a static page or a "content" section. Text supports **bold**, *italic* and [links](/url). */
export interface ContentBlock {
  id: string;
  type: "heading" | "paragraph" | "list" | "image" | "callout" | "button" | "divider";
  text?: string;
  /** heading: 2 or 3 */
  level?: 2 | 3;
  /** list: one item per entry */
  items?: string[];
  ordered?: boolean;
  src?: string;
  alt?: string;
  caption?: string;
  href?: string;
  /** callout: info | warning | success */
  tone?: "info" | "warning" | "success";
}

/** Policy & other static pages, served at /policies/<slug>. */
export interface StaticPage {
  id: string;
  slug: string;
  title: string;
  /** Short summary for search results and the page header */
  description: string;
  blocks: ContentBlock[];
  status: "published" | "draft";
  updatedAt: string;
  order: number;
}

/** A message sent through the contact form. */
export interface ContactMessage {
  id: string;
  name: string;
  phone: string;
  email: string;
  message: string;
  status: "new" | "read";
  createdAt: string;
}
export type SectionType = (typeof SECTION_TYPES)[number];

export interface PageSection {
  id: string;
  /** Page this section belongs to. Only "home" is rendered today. */
  /** Which page (or global template) this section belongs to */
  page: PageKey;
  type: SectionType;
  title: string;
  subtitle: string;
  enabled: boolean;
  order: number;
  config: {
    /** products: which products to show */
    source?: "bestSeller" | "featured" | "newArrival" | "onSale" | "category";
    categorySlug?: string;
    /** products: grid, horizontal rail, or grid with category tabs */
    layout?: "grid" | "rail" | "tabs";
    limit?: number;
    /** products: show the feature banner (Site settings) beside the grid */
    showBanner?: boolean;
    /** "View all" link; empty hides it */
    viewAllHref?: string;
    /** product_main: gallery left + buy box right (default) or the other way round */
    buyBoxPosition?: "right" | "left";
    /** trust_badges: icon + title + text items (empty = use the site's service highlights) */
    items?: { icon: string; title: string; text: string }[];
    /** content / page_hero / image_text / warranty: rich blocks or text */
    blocks?: ContentBlock[];
    text?: string;
    /** image_text: image side */
    imageSide?: "left" | "right";
    /** map: what to search on Google Maps (defaults to the store address) */
    mapQuery?: string;
    /** contact_form: optional fields to show */
    askEmail?: boolean;
    askPhone?: boolean;
    /** post_header / collection_header toggles */
    showCover?: boolean;
    showDate?: boolean;
    showImage?: boolean;
    /** collection_products: default sort */
    sort?: "featured" | "price-asc" | "price-desc" | "newest" | "name";
    /** category_cards: which categories, in order */
    categorySlugs?: string[];
    /** rich_text: simple Markdown */
    body?: string;
    /** banner */
    image?: string;
    mobileImage?: string;
    href?: string;
    alt?: string;
  };
}

/* ------------------------------------------------------------------ */
/* Admin users & permissions                                            */
/* ------------------------------------------------------------------ */

export const PERMISSIONS = ["dashboard", "page_builder", "hero_promo", "products", "categories", "orders", "analytics", "blogs_faqs", "site_settings", "users"] as const;
export type Permission = (typeof PERMISSIONS)[number];

export interface AdminUser {
  id: string;
  username: string;
  name: string;
  email: string;
  /** super_admin has every permission; staff has exactly `permissions` */
  role: "super_admin" | "staff";
  permissions: Permission[];
  active: boolean;
  /** scrypt$<salt>$<hash> */
  passwordHash: string;
  /** Staff only: AES-GCM sealed copy of the password the Admin set, for display in Users (never for super admins) */
  passwordVault?: string | null;
  /** Bumped on password reset so old sessions stop working */
  sessionVersion: number;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  /** Second factor: authenticator app (TOTP) or a code sent by email */
  otpMethod?: "totp" | "email";
  /** Base32 TOTP secret, set once the user confirms enrolment */
  totpSecret?: string | null;
  /** Last accepted TOTP time-step (blocks code replay) */
  totpLastStep?: number;
  /** Pending emailed code (hashed) */
  emailOtp?: { hash: string; expiresAt: number; attempts: number; sentAt: number } | null;
  /** Failed password attempts since the last success, and lockout */
  failedLogins?: number;
  lockedUntil?: number | null;
}

/** AdminUser without secrets, safe to send to the browser */
export type PublicAdminUser = Omit<AdminUser, "passwordHash" | "sessionVersion" | "totpSecret" | "emailOtp" | "totpLastStep" | "passwordVault"> & {
  totpEnabled: boolean;
  /** True when the Admin can view this user's password in Users */
  passwordViewable: boolean;
};

/** Customer review / testimonial, entered by admins from real customer feedback. */
export interface Testimonial {
  id: string;
  name: string;
  city: string;
  quote: string;
  /** 1–5 */
  rating: number;
  /** Optional customer photo (shown in the community strip) */
  image?: string;
  /** Optional YouTube / Facebook / Instagram video link */
  videoUrl?: string;
  productHandle?: string;
  status: "published" | "draft";
  order: number;
}

/** Admin override for an abandoned-cart lead (e.g. marked recovered) */
export interface CartFlag {
  id: string; // = cartId
  status: "recovered" | "abandoned";
  note: string;
  by: string;
  at: string;
}

export interface Subscriber {
  id: string;
  email: string;
  createdAt: string;
}

/** Collections the store manages as lists (settings is a singleton). */
export interface Collections {
  products: Product;
  categories: Category;
  hero: HeroSlide;
  posts: Post;
  faqs: Faq;
  subscribers: Subscriber;
  sections: PageSection;
  testimonials: Testimonial;
  pages: StaticPage;
  messages: ContactMessage;
  cartFlags: CartFlag;
  orders: Order;
  users: AdminUser;
}
export type CollectionKey = keyof Collections;
/** Collections served by the generic /api/admin/[collection] routes (orders & users have their own). */
export const GENERIC_COLLECTIONS = ["products", "categories", "hero", "posts", "faqs", "subscribers", "sections", "testimonials", "pages", "messages"] as const;
export type GenericCollection = (typeof GENERIC_COLLECTIONS)[number];

export interface CartLine {
  key: string;
  productId: string;
  handle: string;
  variantId: string | null;
  title: string;
  model: string | null;
  variantTitle: string | null;
  /** Admin colour swatch chosen (validated at checkout) */
  option?: string | null;
  price: number;
  image: string | null;
  quantity: number;
}
