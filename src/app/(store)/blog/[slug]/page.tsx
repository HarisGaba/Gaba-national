import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCategories, getFaqs, getPosts, getProducts, getSections, getSettings, getTestimonials } from "@/lib/content";
import { TemplateSections } from "@/components/templates/TemplateSections";

type Props = { params: Promise<{ slug: string }> };

async function findPost(slug: string) {
  return (await getPosts()).find((p) => p.slug === slug) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await findPost((await params).slug);
  return post ? { title: post.title, description: post.excerpt } : {};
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
      <TemplateSections sections={sections} ctx={{ settings, categories, products, posts, post, faqs, testimonials }} />
    </div>
  );
}
