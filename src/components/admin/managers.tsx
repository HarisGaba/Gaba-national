"use client";

import { useMemo, useState } from "react";
import { CATEGORY_ICONS, type Category, type Faq, type HeroSlide, type Post, type SiteSettings, type Testimonial } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { slugify } from "@/lib/utils";
import { CrudManager, type CrudConfig } from "./CrudManager";
import { api, ImageField, Panel, Select, StringList, TextArea, TextInput, Toggle, useAdminUi } from "./ui";

/* ------------------------------------------------------------------ */
/* Hero slides + promo bar                                             */
/* ------------------------------------------------------------------ */

const heroConfig: CrudConfig<HeroSlide> = {
  collection: "hero",
  title: "Hero banners",
  description: "Slides in the homepage carousel. Drag rows to reorder; click the status to show or hide a slide.",
  singular: "Slide",
  toggle: { isOn: (s) => s.status === "active", patch: (on) => ({ status: on ? "active" : "draft" }), onLabel: "Active", offLabel: "Draft" },
  blank: () => ({ title: "", subtitle: "", ctaLabel: "Shop now", ctaHref: "/shop", imageDesktop: "", imageMobile: "", showText: true, status: "draft", order: 0 }),
  summary: (s) => ({ title: s.title || s.ctaLabel, subtitle: `${s.ctaLabel ? `${s.ctaLabel} → ` : ""}${s.ctaHref}`, image: s.imageDesktop }),
  Form: ({ draft, set }) => (
    <>
      <ImageField label="Desktop banner" value={draft.imageDesktop} onChange={(v) => set({ imageDesktop: v })} hint="Recommended 1280 × 400 px (16:5)." aspect="aspect-[16/5]" />
      <ImageField label="Mobile banner (optional)" value={draft.imageMobile} onChange={(v) => set({ imageMobile: v })} hint="Recommended 450 × 300 px. Falls back to the desktop image." aspect="aspect-[3/2]" />
      <TextInput label="Headline" value={draft.title} onChange={(v) => set({ title: v })} placeholder="e.g. Infrared Cooker GN-146" />
      <TextArea label="Subtext" rows={2} value={draft.subtitle} onChange={(v) => set({ subtitle: v })} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput label="Button label" value={draft.ctaLabel} onChange={(v) => set({ ctaLabel: v })} />
        <TextInput label="Button link" value={draft.ctaHref} onChange={(v) => set({ ctaHref: v })} hint="e.g. /collections/kitchen-appliances" />
      </div>
      <Toggle label="Show headline, subtext and button over the image" hint="Turn off when the banner artwork already contains its own text." checked={draft.showText} onChange={(v) => set({ showText: v })} />
      <Select label="Status" value={draft.status} onChange={(v) => set({ status: v })} options={[{ value: "active", label: "Active (visible)" }, { value: "draft", label: "Draft (hidden)" }]} />
    </>
  ),
};

export function HeroAdmin({ slides, settings }: { slides: HeroSlide[]; settings: SiteSettings }) {
  const { toast } = useAdminUi();
  const [announcements, setAnnouncements] = useState(settings.announcements);
  const [banner, setBanner] = useState(settings.featureBanner ?? { image: "", href: "/shop", alt: "" });
  const [saving, setSaving] = useState(false);

  async function savePromo() {
    setSaving(true);
    try {
      await api("PUT", "/api/admin/settings/promo", { announcements: announcements.filter((a) => a.trim()), featureBanner: banner.image ? banner : undefined });
      toast("success", "Promo bar and banner saved");
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-10">
      <CrudManager initial={slides} config={heroConfig} />
      <Panel
        title="Promo bar & feature banner"
        description="Top announcement strip (rotates every 5 seconds) and the tall banner beside Featured Products."
        actions={
          <button onClick={savePromo} disabled={saving} className="btn-brand">
            {saving ? "Saving…" : "Save"}
          </button>
        }
      >
        <StringList label="Announcement messages" values={announcements} onChange={setAnnouncements} placeholder="e.g. Same-day delivery in Karachi" />
        <ImageField label="Feature banner image" value={banner.image} onChange={(v) => setBanner({ ...banner, image: v })} hint="Portrait image, about 725 × 800 px. Leave empty to hide." aspect="aspect-[725/800]" />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput label="Banner link" value={banner.href} onChange={(v) => setBanner({ ...banner, href: v })} />
          <TextInput label="Banner alt text" value={banner.alt} onChange={(v) => setBanner({ ...banner, alt: v })} />
        </div>
      </Panel>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */

export function CategoriesAdmin({ categories }: { categories: Category[] }) {
  // Built once so the Form component identity is stable (keeps input focus while typing).
  const config = useMemo<CrudConfig<Category>>(() => {
    const parents = categories.filter((c) => c.group === "main");
    return {
      collection: "categories",
      title: "Categories",
      description: "Main categories appear in the header menu; sub categories appear in the homepage category strip and under their parent. To give a category its own homepage row, add a Products section in Page Builder.",
      singular: "Category",
      blank: () => ({ slug: "", name: "", group: "main", icon: "household", image: "", blurb: "", order: 0 }),
      summary: (c) => ({
        title: c.name,
        subtitle: `/collections/${c.slug}${c.parent ? ` · under ${parents.find((p) => p.slug === c.parent)?.name ?? c.parent}` : ""}`,
        image: c.image ?? "",
        icon: c.icon,
        meta: (
          <span className="hidden shrink-0 gap-1 sm:flex">
            <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-soft">{c.group === "main" ? "Main menu" : "Sub"}</span>
          </span>
        ),
      }),
      Form: ({ draft, set }) => (
        <>
          <TextInput label="Name" value={draft.name} onChange={(v) => set({ name: v, ...(draft.id ? {} : { slug: slugify(v) }) })} required />
          <TextInput label="URL slug" value={draft.slug} onChange={(v) => set({ slug: v })} hint={`Page address: /collections/${draft.slug || "…"}`} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Type" value={draft.group} onChange={(v) => set({ group: v })} options={[{ value: "main", label: "Main (header menu)" }, { value: "sub", label: "Sub category" }]} />
            {draft.group === "sub" && (
              <Select
                label="Parent"
                value={draft.parent ?? ""}
                onChange={(v) => set({ parent: v || undefined })}
                options={[{ value: "", label: "— none —" }, ...parents.map((p) => ({ value: p.slug, label: p.name }))]}
              />
            )}
          </div>
          <div>
            <span className="field-label">Icon</span>
            <div className="grid grid-cols-8 gap-1.5">
              {CATEGORY_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  title={icon}
                  onClick={() => set({ icon })}
                  className={`grid aspect-square place-items-center rounded-md border transition ${draft.icon === icon ? "border-brand bg-brand/10 text-brand" : "border-line hover:border-ink"}`}
                >
                  <Icon name={icon} size={20} />
                </button>
              ))}
            </div>
          </div>
          <ImageField label="Category image" value={draft.image} onChange={(v) => set({ image: v })} hint="Square image shown in the category strip. Optional: the icon is used without one." aspect="aspect-square" />
          <TextInput label="Short description" value={draft.blurb} onChange={(v) => set({ blurb: v })} />
        </>
      ),
    };
  }, [categories]);
  return <CrudManager initial={categories} config={config} />;
}

/* ------------------------------------------------------------------ */
/* Blog posts                                                          */
/* ------------------------------------------------------------------ */

const postConfig: CrudConfig<Post> = {
  collection: "posts",
  title: "Blog & guides",
  description: "Appliance guides shown on the homepage and /blog. Write the article here, or link to an existing post.",
  singular: "Post",
  toggle: { isOn: (p) => p.status === "published", patch: (on) => ({ status: on ? "published" : "draft" }), onLabel: "Published", offLabel: "Draft" },
  blank: () => ({ slug: "", title: "", excerpt: "", cover: "", body: "", externalUrl: "", status: "draft", publishedAt: new Date().toISOString(), order: 0 }),
  summary: (p) => ({ title: p.title, subtitle: p.externalUrl ? `Links to ${p.externalUrl}` : `/blog/${p.slug}`, image: p.cover ?? "" }),
  Form: ({ draft, set }) => (
    <>
      <TextInput label="Title" value={draft.title} onChange={(v) => set({ title: v, ...(draft.id ? {} : { slug: slugify(v) }) })} required />
      <TextInput label="URL slug" value={draft.slug} onChange={(v) => set({ slug: v })} hint={`/blog/${draft.slug || "…"}`} />
      <TextArea label="Excerpt" rows={2} value={draft.excerpt} onChange={(v) => set({ excerpt: v })} hint="One or two sentences for the card." />
      <ImageField label="Cover image" value={draft.cover} onChange={(v) => set({ cover: v })} />
      <TextArea
        label="Article body"
        rows={12}
        value={draft.body}
        onChange={(v) => set({ body: v })}
        hint="Simple formatting: ## Heading, - bullet, 1. numbered, **bold**, [link](https://…). Leave empty to use the external link instead."
        className="font-mono"
      />
      <TextInput label="External link (optional)" value={draft.externalUrl} onChange={(v) => set({ externalUrl: v })} hint="If set, the card opens this URL instead of the article page." />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput label="Publish date" type="date" value={draft.publishedAt.slice(0, 10)} onChange={(v) => set({ publishedAt: v })} />
        <Select label="Status" value={draft.status} onChange={(v) => set({ status: v })} options={[{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }]} />
      </div>
    </>
  ),
};

export function PostsAdmin({ posts }: { posts: Post[] }) {
  return <CrudManager initial={posts} config={postConfig} />;
}

/* ------------------------------------------------------------------ */
/* FAQs                                                                */
/* ------------------------------------------------------------------ */

const faqConfig: CrudConfig<Faq> = {
  collection: "faqs",
  title: "FAQs",
  description: "Questions in the homepage FAQ accordion, in this order.",
  singular: "FAQ",
  toggle: { isOn: (p) => p.status === "published", patch: (on) => ({ status: on ? "published" : "draft" }), onLabel: "Published", offLabel: "Draft" },
  blank: () => ({ question: "", answer: "", status: "published", order: 0 }),
  summary: (f) => ({ title: f.question, subtitle: f.answer }),
  Form: ({ draft, set }) => (
    <>
      <TextInput label="Question" value={draft.question} onChange={(v) => set({ question: v })} required />
      <TextArea label="Answer" rows={6} value={draft.answer} onChange={(v) => set({ answer: v })} />
      <Select label="Status" value={draft.status} onChange={(v) => set({ status: v })} options={[{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }]} />
    </>
  ),
};

export function FaqsAdmin({ faqs }: { faqs: Faq[] }) {
  return <CrudManager initial={faqs} config={faqConfig} />;
}

/* ------------------------------------------------------------------ */
/* Customer reviews                                                    */
/* ------------------------------------------------------------------ */

const reviewConfig: CrudConfig<Testimonial> = {
  collection: "testimonials",
  title: "Customer reviews",
  description: "Shown in the homepage Reviews and Community sections. Reviews with a photo also appear as community tiles.",
  singular: "Review",
  intro: (
    <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Only publish genuine feedback from real customers, with their permission (e.g. from WhatsApp, Facebook or a call). The section stays hidden while there are no published reviews.
    </p>
  ),
  toggle: { isOn: (t) => t.status === "published", patch: (on) => ({ status: on ? "published" : "draft" }), onLabel: "Published", offLabel: "Draft" },
  blank: () => ({ name: "", city: "", quote: "", rating: 5, image: "", videoUrl: "", productHandle: "", status: "draft", order: 0 }),
  summary: (t) => ({ title: `${t.name}${t.city ? ` · ${t.city}` : ""} · ${"★".repeat(t.rating)}`, subtitle: t.quote, image: t.image ?? "" }),
  Form: ({ draft, set }) => (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextInput label="Customer name" value={draft.name} onChange={(v) => set({ name: v })} required />
        <TextInput label="City" value={draft.city} onChange={(v) => set({ city: v })} />
      </div>
      <TextArea label="Review" rows={4} value={draft.quote} onChange={(v) => set({ quote: v })} />
      <Select label="Rating" value={String(draft.rating)} onChange={(v) => set({ rating: Number(v) })} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${"★".repeat(n)} (${n})` }))} />
      <ImageField label="Customer photo (optional)" value={draft.image} onChange={(v) => set({ image: v })} hint="Portrait photo of the customer with their appliance. Shown as a community tile." aspect="aspect-[3/4]" />
      <TextInput label="Video link (optional)" value={draft.videoUrl} onChange={(v) => set({ videoUrl: v })} placeholder="https://www.youtube.com/…" hint="Adds a play button that opens this video." />
      <TextInput label="Product handle (optional)" value={draft.productHandle} onChange={(v) => set({ productHandle: v })} placeholder="3-in-1-blender-grinder-price-pakistan" />
      <Select label="Status" value={draft.status} onChange={(v) => set({ status: v })} options={[{ value: "published", label: "Published" }, { value: "draft", label: "Draft" }]} />
    </>
  ),
};

export function ReviewsAdmin({ reviews }: { reviews: Testimonial[] }) {
  return <CrudManager initial={reviews} config={reviewConfig} />;
}
