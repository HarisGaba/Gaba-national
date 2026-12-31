import Link from "next/link";
import type { Category, Faq, HeroSlide, PageSection, Post, Product, SiteSettings, Testimonial } from "@/types/catalog";
import { categoryFamily, inCategory } from "@/lib/content";
import { HeroCarousel } from "@/components/home/HeroCarousel";
import { CategoryCards, CategoryStrip, categoryImage, CommunityStrip, PostGrid, ReviewsStrip, RichTextSection, SectionHeader, UspStrip } from "@/components/home/Sections";
import { ProductGrid, ProductRail, TabbedProducts } from "@/components/home/ProductCollections";
import { FaqAccordion } from "@/components/home/FaqAccordion";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductGallery } from "@/components/product/ProductGallery";
import { PurchasePanel } from "@/components/product/PurchasePanel";
import { Newsletter } from "@/components/layout/Newsletter";
import { ShopView } from "@/components/shop/ShopView";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Icon } from "@/components/ui/Icon";
import { Markdown } from "@/components/ui/Markdown";
import { ContentBlocks } from "./ContentBlocks";
import { ContactForm } from "./ContactForm";
import { JsonLd } from "@/components/ui/JsonLd";
import { ArtDirectedImage } from "@/components/ui/ArtDirectedImage";
import { SmartImage } from "@/components/ui/SmartImage";
import { cn, waLink } from "@/lib/utils";
import { faqJsonLd } from "@/lib/seo";
import { toCardProducts } from "@/lib/product-card";

/**
 * One renderer for every page built in /admin → Page Builder.
 * Each page passes what it has (the product, the category, the post…); a section
 * that needs something the page doesn't have renders nothing.
 */
export interface TemplateContext {
  settings: SiteSettings;
  categories: Category[];
  products: Product[];
  posts?: Post[];
  faqs?: Faq[];
  testimonials?: Testimonial[];
  slides?: HeroSlide[];
  product?: Product;
  category?: Category;
  post?: Post;
  searchParams?: Record<string, string | undefined>;
  /** Hidden <h1> used when the page has no visible "Page header" section */
  fallbackHeading?: string;
}

const USP_ICONS = ["truck", "bolt", "shield", "headset", "star", "sparkle"];

/** Pages whose main heading comes from their first "Page header" section. */
const HEADER_PAGES = ["about", "contact", "blog"];

export function TemplateSections({ sections, ctx }: { sections: PageSection[]; ctx: TemplateContext }) {
  // One <h1> per page, whatever the admin adds in the Page Builder: on the other pages
  // the product, category, post or home title is the <h1> and page headers become <h2>.
  const h1Id = sections.find((s) => s.type === "page_hero" && HEADER_PAGES.includes(s.page))?.id;
  // FAQ structured data may appear only once per page.
  const faqId = sections.find((s) => s.type === "faqs")?.id;
  return (
    <>
      {ctx.faqs?.length && faqId ? <JsonLd data={faqJsonLd(ctx.faqs)} /> : null}
      {!h1Id && ctx.fallbackHeading && <h1 className="sr-only">{ctx.fallbackHeading}</h1>}
      {sections.map((s) => (
        <div key={s.id} data-section={s.type} data-section-id={s.id}>
          {renderSection(s, ctx, s.id === h1Id)}
        </div>
      ))}
    </>
  );
}

function renderSection(s: PageSection, ctx: TemplateContext, isH1: boolean): React.ReactNode {
  const { settings, categories, products } = ctx;
  const c = s.config;
  switch (s.type) {
    /* ---------- home & shared ---------- */
    case "hero":
      return ctx.slides ? <HeroCarousel slides={ctx.slides} /> : null;
    case "usps":
      return <UspStrip usps={settings.usps} title={s.title} />;
    case "category_cards": {
      const items = (c.categorySlugs ?? [])
        .map((slug) => categories.find((x) => x.slug === slug))
        .filter((x): x is Category => Boolean(x))
        .map((category) => ({ category, image: categoryImage(category, products, categoryFamily(category.slug, categories)), count: inCategory(products, category.slug, categories).length }));
      return <CategoryCards title={s.title} subtitle={s.subtitle} items={items} />;
    }
    case "category_strip":
      return <CategoryStrip title={s.title} subtitle={s.subtitle} categories={categories.filter((x) => x.icon !== "sale" && (x.group === "sub" || x.image))} />;
    case "products":
      return <ProductsSection section={s} products={products} categories={categories} banner={settings.featureBanner} />;
    case "banner":
      return c.image ? <BannerImage image={c.image} mobileImage={c.mobileImage} href={c.href} alt={c.alt || s.title} /> : null;
    case "reviews":
      return <ReviewsStrip title={s.title} subtitle={s.subtitle} reviews={(ctx.testimonials ?? []).slice(0, c.limit ?? 9)} />;
    case "community":
      return <CommunityStrip title={s.title} subtitle={s.subtitle} items={(ctx.testimonials ?? []).slice(0, c.limit ?? 8)} socials={settings.socials} />;
    case "rich_text":
      return <RichTextSection title={s.title} body={c.body ?? ""} />;
    case "guides":
      return ctx.posts?.length ? (
        <section className="container-page pt-12 sm:pt-14">
          <SectionHeader title={s.title} subtitle={s.subtitle} href="/blog" />
          <PostGrid posts={ctx.posts.slice(0, c.limit ?? 3)} />
        </section>
      ) : null;
    case "faqs":
      return ctx.faqs?.length ? (
        <section className="container-page pt-12 sm:pt-14">
          <SectionHeader title={s.title} subtitle={s.subtitle} />
          <div className="mx-auto max-w-3xl">
            <FaqAccordion faqs={ctx.faqs} />
          </div>
        </section>
      ) : null;
    case "newsletter":
      return <Newsletter title={settings.newsletter.title} text={settings.newsletter.text} />;

    /* ---------- any page ---------- */
    case "page_hero": {
      const Heading = isH1 ? "h1" : "h2";
      return (
        <section className={cn("relative overflow-hidden", c.image ? "bg-ink text-white" : "border-b border-line bg-gradient-to-r from-surface to-white")}>
          {c.image && <SmartImage src={c.image} alt="" sizes="100vw" width={1920} height={600} priority={isH1} className="absolute inset-0 h-full w-full object-cover opacity-45" />}
          <div className="container-page relative py-12 sm:py-16">
            <Heading className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">{s.title}</Heading>
            {c.text && <p className={cn("mt-3 max-w-2xl text-base sm:text-lg", c.image ? "text-white/85" : "text-ink-soft")}>{c.text}</p>}
          </div>
        </section>
      );
    }
    case "content":
      return (
        <section className="container-page pt-10 sm:pt-12">
          <div className="mx-auto max-w-3xl">
            {/* The section title is an admin label; headings live inside the blocks. */}
            <ContentBlocks blocks={c.blocks ?? []} />
          </div>
        </section>
      );
    case "image_text":
      return c.image ? (
        <section className="container-page pt-12 sm:pt-14">
          <div className="grid items-center gap-8 md:grid-cols-2">
            <SmartImage src={c.image} alt={c.alt || s.title} sizes="(max-width: 767px) 100vw, 640px" width={1200} height={900} className={cn("h-auto w-full rounded-2xl border border-line object-cover", c.imageSide === "right" && "md:order-last")} />
            <div>
              {s.title && <h2 className="mb-4 font-display text-2xl font-extrabold">{s.title}</h2>}
              <ContentBlocks blocks={c.blocks ?? []} />
            </div>
          </div>
        </section>
      ) : null;

    /* ---------- product template ---------- */
    case "product_main":
      return ctx.product ? <ProductMain product={ctx.product} buyBoxLeft={c.buyBoxPosition === "left"} /> : null;
    case "trust_badges": {
      const items = c.items?.length ? c.items : settings.usps.slice(0, 4).map((u, i) => ({ icon: USP_ICONS[i % USP_ICONS.length], title: u.title, text: u.text }));
      return items.length ? (
        <section className="container-page pt-8">
          <ul className="grid gap-3 rounded-xl bg-surface p-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
            {items.map((u) => (
              <li key={u.title} className="flex items-start gap-2.5">
                <Icon name={u.icon} size={18} className="mt-0.5 shrink-0 text-brand" />
                <span>
                  <span className="block font-semibold">{u.title}</span>
                  <span className="text-xs text-muted">{u.text}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null;
    }
    case "warranty": {
      const text = ctx.product?.overrides?.warrantyText || c.text;
      return text ? (
        <section className="container-page pt-6">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            <Icon name="shield" size={20} className="mt-0.5 shrink-0" />
            <span>
              <strong className="block">{s.title || "Official warranty"}</strong>
              {text}{" "}
              <Link href="/policies/warranty-policy" className="font-semibold underline-offset-2 hover:underline">
                Warranty policy
              </Link>
            </span>
          </div>
        </section>
      ) : null;
    }
    case "specs":
      return ctx.product && (ctx.product.specs.length > 0 || ctx.product.model) ? (
        <section className="container-page pt-12">
          <h2 className="section-title mb-4">{s.title || "Specifications"}</h2>
          <table className="w-full max-w-3xl overflow-hidden rounded-xl border border-line text-sm">
            <tbody>
              {ctx.product.model && (
                <tr className="border-b border-line">
                  <th className="w-2/5 bg-surface px-4 py-2.5 text-left font-medium text-ink-soft">Model</th>
                  <td className="px-4 py-2.5 font-semibold">{ctx.product.model}</td>
                </tr>
              )}
              {ctx.product.specs.map((sp) => (
                <tr key={sp.label} className="border-b border-line last:border-0">
                  <th className="w-2/5 bg-surface px-4 py-2.5 text-left font-medium text-ink-soft">{sp.label}</th>
                  <td className="px-4 py-2.5">{sp.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null;
    case "description":
      return ctx.product?.description ? (
        <section className="container-page pt-12">
          <h2 className="section-title mb-4">{s.title || "Description"}</h2>
          <div className="max-w-3xl whitespace-pre-line text-sm leading-7 text-ink-soft">{ctx.product.description}</div>
        </section>
      ) : null;
    case "product_banner": {
      // A product's own banner replaces the template's banner.
      const own = ctx.product?.overrides?.banner;
      const image = own?.image || c.image;
      return image ? <BannerImage image={image} mobileImage={own ? undefined : c.mobileImage} href={(own ? own.href : c.href) || "/shop"} alt={(own ? own.alt : c.alt) || s.title} /> : null;
    }
    case "related_products": {
      const p = ctx.product;
      if (!p) return null;
      const related = products.filter((x) => x.id !== p.id && x.categories.some((cat) => p.categories.includes(cat))).slice(0, c.limit ?? 10);
      if (!related.length) return null;
      const primary = categories.find((cat) => p.categories.includes(cat.slug) && cat.group === "main");
      return (
        <section className="container-page pt-14">
          <SectionHeader title={s.title || "You may also like"} subtitle={s.subtitle} />
          {c.layout === "grid" ? <ProductGrid products={toCardProducts(related)} /> : <ProductRail products={toCardProducts(related)} viewAllHref={primary ? `/collections/${primary.slug}` : "/shop"} />}
        </section>
      );
    }

    /* ---------- collection template ---------- */
    case "collection_header": {
      const cat = ctx.category;
      if (!cat) return null;
      const parent = cat.parent ? categories.find((x) => x.slug === cat.parent) : undefined;
      const children = categories.filter((x) => x.parent === cat.slug);
      return (
        <div className="border-b border-line bg-gradient-to-r from-surface to-white">
          <div className="container-page flex items-center gap-6 py-8">
            <div className="min-w-0 flex-1">
              <Breadcrumbs items={[...(parent ? [{ label: parent.name, href: `/collections/${parent.slug}` }] : []), { label: cat.name }]} />
              <h1 className="mt-3 font-display text-2xl font-extrabold uppercase tracking-wide sm:text-4xl">{cat.name}</h1>
              {cat.blurb && <p className="mt-2 max-w-xl text-sm text-ink-soft">{cat.blurb}</p>}
              {children.length > 0 && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {children.map((x) => (
                    <Link key={x.id} href={`/collections/${x.slug}`} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-sm font-medium hover:border-brand hover:text-brand">
                      <Icon name={x.icon} size={15} /> {x.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>
            {c.showImage !== false && (
              <span className="hidden h-28 w-28 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-white sm:grid">
                {cat.image ? <SmartImage src={cat.image} alt={`Gaba National ${cat.name}`} sizes="112px" width={300} height={300} className="h-full w-full object-contain p-2" /> : <Icon name={cat.icon} size={56} strokeWidth={1.2} className="text-brand" />}
              </span>
            )}
          </div>
        </div>
      );
    }
    case "collection_products": {
      const cat = ctx.category;
      if (!cat) return null;
      const items = inCategory(products, cat.slug, categories);
      const children = categories.filter((x) => x.parent === cat.slug);
      const sp = ctx.searchParams ?? {};
      return (
        <div className="container-page py-8">
          {items.length ? (
            <ShopView
              products={toCardProducts(items)}
              tabs={children.map((x) => ({ slug: x.slug, name: x.name, family: categoryFamily(x.slug, categories) }))}
              categoryNames={Object.fromEntries(categories.map((x) => [x.slug, x.name]))}
              initial={{ q: sp.q, category: sp.category, sort: sp.sort ?? c.sort }}
            />
          ) : (
            <div className="rounded-xl border border-dashed border-line py-16 text-center">
              <Icon name={cat.icon} size={40} className="mx-auto text-muted" />
              <p className="mt-3 font-semibold">No {cat.name.toLowerCase()} products listed yet</p>
              <p className="mt-1 text-sm text-muted">New stock is added regularly. Browse the full range in the meantime.</p>
              <Link href="/shop" className="btn-brand mt-5">
                View all products
              </Link>
            </div>
          )}
        </div>
      );
    }

    /* ---------- contact ---------- */
    case "contact_details": {
      const ct = settings.contact;
      const tel = (p: string) => `tel:${p.replace(/[^0-9+]/g, "")}`;
      return (
        <section className="container-page pt-10">
          {s.title && <h2 className="section-title mb-5">{s.title}</h2>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {ct.phones.length > 0 && (
              <div className="card p-5">
                <Icon name="phone" size={22} className="text-brand" />
                <h3 className="mt-3 font-bold">Call us</h3>
                {ct.phones.map((p) => (
                  <a key={p} href={tel(p)} className="block text-lg font-semibold hover:text-brand">
                    {p}
                  </a>
                ))}
                {ct.hours && <p className="mt-1 text-sm text-muted">{ct.hours}</p>}
              </div>
            )}
            {ct.email && (
              <div className="card p-5">
                <Icon name="mail" size={22} className="text-brand" />
                <h3 className="mt-3 font-bold">Email</h3>
                <a href={`mailto:${ct.email}`} className="break-all font-semibold hover:text-brand">
                  {ct.email}
                </a>
              </div>
            )}
            {ct.whatsapp && (
              <div className="card p-5">
                <Icon name="whatsapp" size={22} className="text-brand" />
                <h3 className="mt-3 font-bold">WhatsApp</h3>
                <a href={waLink(ct.whatsapp)} target="_blank" rel="noopener noreferrer" className="font-semibold hover:text-brand">
                  {ct.whatsapp}
                </a>
              </div>
            )}
            {ct.address && (
              <div className="card p-5">
                <Icon name="pin" size={22} className="text-brand" />
                <h3 className="mt-3 font-bold">Head office</h3>
                <p className="text-sm text-ink-soft">{ct.address}</p>
              </div>
            )}
            <div className="card p-5">
              <Icon name="truck" size={22} className="text-brand" />
              <h3 className="mt-3 font-bold">Where is my order?</h3>
              <p className="text-sm text-ink-soft">
                Track it with your order number on the{" "}
                <Link href="/track" className="font-semibold text-brand hover:underline">
                  Track Order
                </Link>{" "}
                page.
              </p>
            </div>
          </div>
        </section>
      );
    }
    case "contact_form":
      return (
        <section className="container-page pt-12">
          <div className="mx-auto max-w-2xl">
            <SectionHeader title={s.title || "Send us a message"} subtitle={s.subtitle} />
            <ContactForm askEmail={c.askEmail !== false} askPhone={c.askPhone !== false} />
          </div>
        </section>
      );
    case "map": {
      const q = c.mapQuery || settings.contact.address;
      return q ? (
        <section className="container-page pt-12">
          {s.title && <h2 className="section-title mb-4">{s.title}</h2>}
          <div className="overflow-hidden rounded-2xl border border-line">
            <iframe
              title={`Map: ${q}`}
              src={`https://maps.google.com/maps?q=${encodeURIComponent(q)}&z=15&output=embed`}
              className="h-[320px] w-full sm:h-[420px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          <p className="mt-2 text-sm text-muted">
            <Icon name="pin" size={14} className="mr-1 inline" />
            {q} ·{" "}
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
              Open in Google Maps
            </a>
          </p>
        </section>
      ) : null;
    }

    /* ---------- blog ---------- */
    case "blog_list":
      return (
        <section className="container-page pt-10">
          {ctx.posts?.length ? <PostGrid posts={ctx.posts} /> : <p className="text-muted">No articles published yet.</p>}
        </section>
      );
    case "post_header": {
      const post = ctx.post;
      if (!post) return null;
      return (
        <header className="container-page max-w-3xl pt-8">
          <Breadcrumbs items={[{ label: "Guides & Blog", href: "/blog" }, { label: post.title }]} />
          {c.showDate !== false && (
            <time dateTime={post.publishedAt} className="mt-6 block text-xs font-bold uppercase tracking-widest text-brand">
              {new Date(post.publishedAt).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" })}
            </time>
          )}
          <h1 className="mt-2 font-display text-3xl font-extrabold leading-tight sm:text-4xl">{post.title}</h1>
          {post.excerpt && <p className="mt-4 text-lg text-ink-soft">{post.excerpt}</p>}
          {c.showCover !== false && post.cover && <SmartImage src={post.cover} alt={post.title} sizes="(max-width: 767px) 100vw, 768px" width={1200} height={675} priority className="mt-8 h-auto w-full rounded-2xl border border-line object-cover" />}
        </header>
      );
    }
    case "post_body":
      return ctx.post ? (
        <article className="container-page max-w-3xl pt-8">
          <Markdown source={ctx.post.body} />
        </article>
      ) : null;
    case "related_posts": {
      const others = (ctx.posts ?? []).filter((p) => p.id !== ctx.post?.id).slice(0, c.limit ?? 3);
      return others.length ? (
        <section className="container-page pt-14">
          <SectionHeader title={s.title || "More guides"} subtitle={s.subtitle} href="/blog" />
          <PostGrid posts={others} />
        </section>
      ) : null;
    }
    default:
      return null;
  }
}

/* ---------------- pieces ---------------- */

function BannerImage({ image, mobileImage, href, alt }: { image: string; mobileImage?: string; href?: string; alt?: string }) {
  return (
    <section className="container-page pt-12 sm:pt-14">
      <Link href={href || "/shop"} className="block overflow-hidden rounded-xl">
        <ArtDirectedImage desktop={image} mobile={mobileImage} alt={alt || "Gaba National offer"} width={1600} height={400} breakpoint={640} className="h-auto w-full object-cover" />
      </Link>
    </section>
  );
}

function ProductMain({ product, buyBoxLeft }: { product: Product; buyBoxLeft: boolean }) {
  return (
    <section className="container-page pt-6" data-buybox={buyBoxLeft ? "left" : "right"}>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <div className={cn("min-w-0", buyBoxLeft && "lg:order-last")}>
          <ProductGallery product={product} />
        </div>
        <div className="min-w-0">
          {product.model && <p className="inline-flex rounded bg-ink px-2 py-1 font-display text-xs font-bold tracking-widest text-white">MODEL {product.model}</p>}
          <h1 className="mt-3 font-display text-2xl font-bold leading-tight sm:text-3xl">{product.title}</h1>
          <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
            <span className={product.available ? "text-green-700" : "text-muted"}>● {product.available ? "In stock" : "Out of stock"}</span>
            {product.overrides?.badge && <span className="rounded bg-brand px-2 py-0.5 text-white">{product.overrides.badge}</span>}
            {product.flags.bestSeller && <span className="rounded bg-brand/10 px-2 py-0.5 text-brand">Best Seller</span>}
            {product.flags.newArrival && <span className="rounded bg-ink/10 px-2 py-0.5">New Arrival</span>}
          </div>
          <div className="mt-6 border-t border-line pt-6">
            <PurchasePanel product={product} />
          </div>
        </div>
      </div>
    </section>
  );
}

function pickProducts(section: PageSection, products: Product[], categories: Category[]): Product[] {
  const c = section.config;
  switch (c.source) {
    case "featured":
      return products.filter((p) => p.flags.featured);
    case "newArrival":
      return products.filter((p) => p.flags.newArrival);
    case "onSale":
      return products.filter((p) => p.compareAtPrice && p.compareAtPrice > p.price);
    case "category":
      return c.categorySlug ? inCategory(products, c.categorySlug, categories) : [];
    default:
      return products.filter((p) => p.flags.bestSeller);
  }
}

function ProductsSection({ section, products, categories, banner }: { section: PageSection; products: Product[]; categories: Category[]; banner?: { image: string; href: string; alt: string } }) {
  // In-stock first, so rows lead with things people can buy.
  const items = toCardProducts(
    pickProducts(section, products, categories)
      .sort((a, b) => Number(b.available) - Number(a.available))
      .slice(0, section.config.limit ?? 10),
  );
  if (!items.length) return null;
  const viewAll = section.config.viewAllHref || undefined;
  const withBanner = section.config.showBanner && banner;
  let body: React.ReactNode;
  if (withBanner) {
    body = (
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Link href={banner.href} className="group hidden overflow-hidden rounded-xl bg-ink sm:block">
          <SmartImage src={banner.image} alt={banner.alt} sizes="(max-width: 1023px) 100vw, 420px" width={725} height={800} className="h-full max-h-[640px] w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.03] lg:max-h-none" />
        </Link>
        <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3">
          {items.map((p) => (
            <li key={p.id} className="flex min-w-0">
              <ProductCard product={p} className="w-full" />
            </li>
          ))}
        </ul>
      </div>
    );
  } else if (section.config.layout === "rail") {
    body = <ProductRail products={items} viewAllHref={viewAll} />;
  } else if (section.config.layout === "tabs") {
    body = <TabbedProducts products={items} tabs={categories.filter((x) => x.icon !== "sale").map((x) => ({ slug: x.slug, name: x.name }))} />;
  } else {
    body = <ProductGrid products={items} />;
  }
  return (
    <section className="container-page pt-12 sm:pt-14">
      <SectionHeader title={section.title} subtitle={section.subtitle} href={section.config.layout === "rail" && !withBanner ? undefined : viewAll} />
      {body}
    </section>
  );
}
