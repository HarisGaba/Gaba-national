import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSettings, getStaticPage, getStaticPages } from "@/lib/content";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ContentBlocks } from "@/components/templates/ContentBlocks";
import { pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  return (await getStaticPages()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [page, s] = await Promise.all([getStaticPage((await params).slug), getSettings()]);
  if (!page) return {};
  return pageMetadata({ title: page.title, description: page.description || `${page.title} of ${s.brand.name}, home appliances in Pakistan.`, path: `/policies/${page.slug}`, siteName: s.brand.name });
}

/** /policies/<slug>: static pages edited in /admin → Page Builder → Policy Pages. */
export default async function PolicyPage({ params }: Props) {
  const { slug } = await params;
  const [page, all] = await Promise.all([getStaticPage(slug), getStaticPages()]);
  if (!page) notFound();
  return (
    <div className="container-page py-8">
      <Breadcrumbs items={[{ label: page.title }]} />
      <div className="mt-6 grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Policies" className="order-last lg:order-first">
          <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted">Policies</p>
          <ul className="space-y-1 text-sm">
            {all.map((p) => (
              <li key={p.id}>
                <Link href={`/policies/${p.slug}`} className={cn("block rounded-md px-3 py-2 hover:bg-surface", p.slug === slug ? "bg-surface font-semibold text-brand" : "text-ink-soft")}>
                  {p.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article className="max-w-3xl">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{page.title}</h1>
          {page.description && <p className="mt-2 text-ink-soft">{page.description}</p>}
          <p className="mt-1 text-xs text-muted">Last updated {new Date(page.updatedAt).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" })}</p>
          <ContentBlocks blocks={page.blocks} className="mt-6" />
        </article>
      </div>
    </div>
  );
}
