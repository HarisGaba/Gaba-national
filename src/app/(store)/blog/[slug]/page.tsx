import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCategories, getFaqs, getPosts, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";
import { JsonLd } from "@/components/ui/JsonLd";
import { articleJsonLd, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

async function findPost(slug: string) {
  return (await getPosts()).find((p) => p.slug === slug) ?? null;
}

export async function generateStaticParams() {
  return (await getPosts()).filter((p) => !p.externalUrl).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [post, s] = await Promise.all([findPost((await params).slug), getSettings()]);
  if (!post) return {};
  return pageMetadata({
    title: post.title,
    description: post.excerpt,
    path: `/blog/${post.slug}`,
    siteName: s.brand.name,
    keywords: [post.title, s.brand.name, "home appliances Pakistan"],
    images: post.cover ? [{ url: post.cover, alt: post.title }] : undefined,
    article: { publishedTime: post.publishedAt },
  });
}

/** Every post uses the global "Blog Post Template" from /admin → Page Builder. */
export default async function PostPage({ params }: Props) {
  const { slug } = await params;
  const [post, settings, sections, categories, products, posts, faqs, testimonials] = await Promise.all([
    findPost(slug),
    getSettings(),
    getSections("blog_post"),
    getCategories(),
    getProducts(),
    getPosts(),
    getFaqs(),
    getTestimonials(),
  ]);
  if (!post) notFound();
  if (!post.body && post.externalUrl) redirect(post.externalUrl);
  return (
    <div className="pb-8">
      <JsonLd data={articleJsonLd(post)} />
      <TemplateSections sections={sections} ctx={{ settings, categories, products, posts, post, faqs, testimonials }} />
    </div>
  );
}
