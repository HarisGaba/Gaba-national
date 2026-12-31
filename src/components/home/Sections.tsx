import Link from "next/link";
import type { Category, Post, Product, SiteSettings, Testimonial } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { SmartImage } from "@/components/ui/SmartImage";
import { Markdown } from "@/components/ui/Markdown";
import { cn } from "@/lib/utils";

const USP_ICONS = ["truck", "bolt", "shield", "headset", "star", "sparkle"];

/** Trust row: centered icon, title and line of text per column. */
export function UspStrip({ usps, title }: { usps: SiteSettings["usps"]; title?: string }) {
  if (!usps.length) return null;
  return (
    <section className="mt-14 border-y border-line bg-surface/70" aria-label={title || "Why shop with us"}>
      <ul className="container-page grid grid-cols-2 gap-x-4 gap-y-7 py-9 lg:grid-cols-4">
        {usps.map((u, i) => (
          <li key={u.title} className="flex flex-col items-center px-1 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-full bg-white text-brand shadow-sm ring-1 ring-line">
              <Icon name={USP_ICONS[i % USP_ICONS.length]} size={22} />
            </span>
            <span className="mt-3 text-sm font-bold">{u.title}</span>
            <span className="mt-0.5 text-xs leading-5 text-muted">{u.text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Centered section heading with a short brand underline in the Gaba colours. */
export function SectionHeader({ title, subtitle, href, linkLabel = "View all" }: { title: string; subtitle?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="mb-6 text-center sm:mb-8">
      <h2 className="font-display text-[22px] font-extrabold tracking-tight text-ink sm:text-3xl">{title}</h2>
      <span className="mx-auto mt-2.5 block h-1 w-12 rounded-full bg-brand" aria-hidden="true" />
      {subtitle && <p className="mx-auto mt-3 max-w-xl text-sm text-muted">{subtitle}</p>}
      {href && (
        <Link href={href} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-ink-soft hover:text-brand">
          {linkLabel} <Icon name="arrow" size={15} />
        </Link>
      )}
    </div>
  );
}

/** Small icon/image strip (the older Gaba layout); kept as an optional section. */
export function CategoryStrip({ categories, title, subtitle }: { categories: Category[]; title: string; subtitle?: string }) {
  if (!categories.length) return null;
  return (
    <section className="container-page pt-12">
      <SectionHeader title={title} subtitle={subtitle} />
      <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-5 sm:px-0 xl:grid-cols-10">
        {categories.map((c) => (
          <li key={c.id} className="w-[30%] shrink-0 snap-start sm:w-auto">
            <Link href={`/collections/${c.slug}`} className="group flex flex-col items-center gap-2.5 text-center">
              <span className="grid aspect-square w-full place-items-center overflow-hidden rounded-2xl border border-line bg-surface transition group-hover:border-brand group-hover:shadow-md">
                {c.image ? (
                  <SmartImage src={c.image} alt={`Gaba National ${c.name}`} sizes="(max-width: 639px) 30vw, 140px" width={300} height={300} className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105" />
                ) : (
                  <Icon name={c.icon} size={44} strokeWidth={1.3} className="text-brand" />
                )}
              </span>
              <span className="text-[13px] font-semibold leading-tight group-hover:text-brand">{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const CARD_TONES = [
  "bg-gradient-to-br from-[#ec2422] to-[#9e0f0e] text-white",
  "bg-gradient-to-br from-[#26262a] to-[#0d0d0f] text-white",
  "bg-gradient-to-br from-[#f4f4f5] to-[#e4e4e7] text-ink",
  "bg-gradient-to-br from-[#b3191a] to-[#5e0b0b] text-white",
];

/** "Popular Categories": large portrait cards in Gaba red/black/white. */
export function CategoryCards({ title, subtitle, items }: { title: string; subtitle?: string; items: { category: Category; image: string | null; count: number }[] }) {
  if (!items.length) return null;
  return (
    <section className="container-page pt-12 sm:pt-14">
      <SectionHeader title={title} subtitle={subtitle} />
      <ul className={cn("grid grid-cols-2 gap-3 sm:gap-4", items.length >= 4 ? "md:grid-cols-4" : items.length === 3 ? "md:grid-cols-3" : "")}>
        {items.map(({ category: c, image, count }, i) => (
          <li key={c.id}>
            <Link
              href={`/collections/${c.slug}`}
              className={cn("group relative flex aspect-[3/4] flex-col overflow-hidden rounded-2xl p-4 shadow-sm transition hover:shadow-xl sm:p-5 md:p-4 lg:p-6", CARD_TONES[i % CARD_TONES.length])}
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-75 sm:text-xs">Shop</span>
              <span className="mt-1 break-words font-display text-[15px] font-black uppercase leading-[1.05] min-[400px]:text-lg sm:text-2xl md:text-[15px] lg:text-xl xl:text-3xl">{c.name}</span>
              <span className="mt-1 text-[11px] opacity-75 sm:text-xs">
                {count} {count === 1 ? "product" : "products"}
              </span>
              <span className="relative mt-3 grid min-h-0 w-full flex-1 place-items-center overflow-hidden rounded-xl bg-white">
                {image ? (
                  <SmartImage src={image} alt={`Gaba National ${c.name}`} sizes="(max-width: 767px) 45vw, 280px" className="absolute inset-0 h-full w-full object-contain p-1.5 transition-transform duration-500 group-hover:scale-105 lg:p-3" />
                ) : (
                  <Icon name={c.icon} size={56} strokeWidth={1.2} className="text-brand" />
                )}
              </span>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wide sm:text-sm">
                Shop now <Icon name="arrow" size={15} className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stars({ rating }: { rating: number }) {
  return (
    <span className="flex gap-0.5 text-[#f5a623]" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <svg key={n} width="16" height="16" viewBox="0 0 24 24" fill={n <= rating ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z" />
        </svg>
      ))}
    </span>
  );
}

/** Customer reviews entered in Admin → Reviews. Hidden until there is at least one. */
export function ReviewsStrip({ title, subtitle, reviews }: { title: string; subtitle?: string; reviews: Testimonial[] }) {
  if (!reviews.length) return null;
  return (
    <section className="container-page pt-14">
      <SectionHeader title={title} subtitle={subtitle} />
      <ul className="no-scrollbar -mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-3">
        {reviews.map((r) => (
          <li key={r.id} className="w-[85%] shrink-0 snap-start sm:w-auto">
            <figure className="flex h-full flex-col rounded-xl border border-line bg-white p-5 text-center">
              <span className="mx-auto">
                <Stars rating={r.rating} />
              </span>
              <blockquote className="mt-3 flex-1 text-sm leading-6 text-ink-soft">&ldquo;{r.quote}&rdquo;</blockquote>
              <figcaption className="mt-4 text-sm font-bold">
                {r.name}
                {r.city && <span className="font-normal text-muted"> · {r.city}</span>}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * "What people say" photo/video tiles from reviews that have a photo; falls back
 * to a follow-us band with the brand's real social links.
 */
export function CommunityStrip({ title, subtitle, items, socials }: { title: string; subtitle?: string; items: Testimonial[]; socials: SiteSettings["socials"] }) {
  const tiles = items.filter((t) => t.image);
  if (!tiles.length && !socials.length) return null;
  return (
    <section className="container-page pt-14">
      <SectionHeader title={title} subtitle={subtitle} />
      {tiles.length > 0 && (
        <ul className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-5">
          {tiles.map((t) => {
            const inner = (
              <>
                <SmartImage src={t.image!} alt={`Gaba National customer ${t.name}${t.city ? `, ${t.city}` : ""}`} sizes="(max-width: 639px) 44vw, 260px" width={900} height={1200} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 pt-10 text-left text-white">
                  <span className="block text-sm font-bold">{t.name}</span>
                  {t.city && <span className="text-xs opacity-80">{t.city}</span>}
                </span>
                {t.videoUrl && (
                  <span className="absolute left-1/2 top-1/2 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand text-white shadow-lg">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <path d="M8 5v14l11-7L8 5Z" />
                    </svg>
                  </span>
                )}
              </>
            );
            return (
              <li key={t.id} className="w-[44%] shrink-0 snap-start sm:w-auto">
                {t.videoUrl ? (
                  <a href={t.videoUrl} target="_blank" rel="noopener noreferrer" className="group relative block aspect-[3/4] overflow-hidden rounded-xl bg-surface" aria-label={`Watch ${t.name}'s video`}>
                    {inner}
                  </a>
                ) : (
                  <div className="group relative aspect-[3/4] overflow-hidden rounded-xl bg-surface">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {socials.length > 0 && (
        <ul className={cn("flex flex-wrap justify-center gap-3", tiles.length > 0 && "mt-6")}>
          {socials.map((s) => (
            <li key={s.platform + s.url}>
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-4 py-2.5 text-sm font-semibold capitalize transition hover:border-brand hover:bg-brand hover:text-white"
              >
                <Icon name={s.platform} size={18} /> Follow on {s.platform === "x" ? "X" : s.platform}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RichTextSection({ title, body }: { title: string; body: string }) {
  if (!body.trim()) return null;
  return (
    <section className="container-page pt-14">
      <div className="mx-auto max-w-3xl text-center">
        {title && <h2 className="font-display text-lg font-extrabold">{title}</h2>}
        <div className="mt-3 [&_div]:space-y-3 [&_div]:text-sm [&_div]:leading-6 [&_div]:text-muted">
          <Markdown source={body} />
        </div>
      </div>
    </section>
  );
}

export function GuidesStrip({ posts }: { posts: Post[] }) {
  if (!posts.length) return null;
  return (
    <section className="container-page pt-14">
      <SectionHeader title="Guides & Blog" subtitle="Practical tips for buying and using your appliances" href="/blog" />
      <PostGrid posts={posts.slice(0, 3)} />
    </section>
  );
}

export function PostGrid({ posts }: { posts: Post[] }) {
  return (
    <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((p) => {
        const href = p.externalUrl || `/blog/${p.slug}`;
        return (
          <li key={p.id}>
            <a
              href={href}
              {...(p.externalUrl ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-white transition hover:shadow-lg"
            >
              <div className="aspect-[16/9] overflow-hidden bg-surface">
                {p.cover ? (
                  <SmartImage src={p.cover} alt={p.title} sizes="(max-width: 639px) 100vw, 420px" width={1200} height={675} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                ) : (
                  <div className="grid h-full place-items-center text-brand">
                    <Icon name="book" size={40} />
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col p-5">
                <p className="text-[11px] font-bold uppercase tracking-widest text-brand">Guide</p>
                <h3 className="mt-1.5 font-display text-lg font-bold leading-snug group-hover:text-brand">{p.title}</h3>
                {p.excerpt && <p className="mt-2 line-clamp-2 text-sm text-ink-soft">{p.excerpt}</p>}
                <span className="mt-auto inline-flex items-center gap-1 pt-4 text-sm font-semibold">
                  Read more <Icon name={p.externalUrl ? "external" : "arrow"} size={15} />
                </span>
              </div>
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** First product image in a category family, used when a category has no image of its own. */
export function categoryImage(category: Category, products: Product[], family: string[]): string | null {
  if (category.image) return category.image;
  const inFamily = products.filter((p) => p.images.length && p.categories.some((c) => family.includes(c)));
  // Prefer a best seller, then featured, then anything in stock, so the card shows a flagship product.
  const pick = inFamily.find((p) => p.flags.bestSeller) ?? inFamily.find((p) => p.flags.featured) ?? inFamily.find((p) => p.available) ?? inFamily[0];
  return pick?.images[0]?.src ?? null;
}
