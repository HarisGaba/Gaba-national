import Link from "next/link";
import { redirect } from "next/navigation";
import { store } from "@/lib/store";
import { firstAllowedPath, getSessionUser } from "@/lib/admin-session";
import { can } from "@/lib/permissions";
import { ORDER_STATUS_LABEL, STATUS_TONE } from "@/lib/order-labels";
import { Icon } from "@/components/ui/Icon";
import { SaleReadiness } from "@/components/admin/SaleReadiness";
import { cn, formatPrice } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!can(user, "dashboard")) redirect(firstAllowedPath(user) ?? "/admin/account");

  const [products, categories, hero, posts, faqs, subscribers, orders, sections] = await Promise.all([
    store.list("products"),
    store.list("categories"),
    store.list("hero"),
    store.list("posts"),
    store.list("faqs"),
    store.list("subscribers"),
    store.list("orders"),
    store.list("sections"),
  ]);

  const since = Date.now() - 30 * 24 * 3600_000;
  const recentOrders = orders.filter((o) => Date.parse(o.createdAt) >= since && o.status !== "cancelled" && o.status !== "refunded");
  const stats = [
    can(user, "orders") && { label: "Orders (30 days)", value: recentOrders.length, sub: `${formatPrice(recentOrders.reduce((n, o) => n + o.total, 0))} sales`, href: "/admin/orders", icon: "cart" },
    can(user, "orders") && { label: "Need action", value: orders.filter((o) => o.status === "pending" || o.status === "confirmed").length, sub: "pending / confirmed", href: "/admin/orders?status=pending", icon: "alert" },
    can(user, "products") && { label: "Products", value: products.length, sub: `${products.filter((p) => !p.available).length} sold out`, href: "/admin/products", icon: "box" },
    can(user, "page_builder") && { label: "Homepage sections", value: sections.filter((s) => s.enabled).length, sub: `of ${sections.length} enabled`, href: "/admin/builder", icon: "grid" },
    can(user, "categories") && { label: "Categories", value: categories.length, sub: `${categories.filter((c) => c.group === "main").length} in main nav`, href: "/admin/categories", icon: "layers" },
    can(user, "hero_promo") && { label: "Hero slides", value: hero.length, sub: `${hero.filter((h) => h.status === "active").length} active`, href: "/admin/hero", icon: "image" },
    can(user, "blogs_faqs") && { label: "Blog posts", value: posts.length, sub: `${faqs.length} FAQs`, href: "/admin/posts", icon: "book" },
  ].filter(Boolean) as { label: string; value: number; sub: string; href: string; icon: string }[];
  const latest = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const missingImages = products.filter((p) => !p.images.length).length;
  const lowStock = products.filter((p) => typeof p.stock === "number" && p.stock > 0 && p.stock <= 3);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Welcome, {user.name || user.username}</h1>
          <p className="mt-1 text-sm text-muted">Everything you change here is live on the storefront as soon as you save.</p>
        </div>
        <div className="flex gap-2">
          {can(user, "products") && (
            <Link href="/admin/products/new" className="btn-brand">
              <Icon name="plus" size={16} /> Add product
            </Link>
          )}
          {can(user, "page_builder") && (
            <Link href="/admin/builder" className="btn-outline">
              <Icon name="grid" size={16} /> Page builder
            </Link>
          )}
        </div>
      </div>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label}>
            <Link href={s.href} className="card flex items-center gap-4 p-5 transition hover:border-ink">
              <span className="grid h-11 w-11 place-items-center rounded-lg bg-brand/10 text-brand">
                <Icon name={s.icon} size={21} />
              </span>
              <span>
                <span className="block text-2xl font-bold leading-none">{s.value}</span>
                <span className="mt-1 block text-sm text-muted">
                  {s.label} · {s.sub}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {(can(user, "products") || can(user, "site_settings")) && <SaleReadiness />}

      {can(user, "products") && (missingImages > 0 || lowStock.length > 0) && (
        <div className="card border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold">
            <Icon name="alert" size={18} /> Catalog to-dos
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-6">
            {missingImages > 0 && <li>{missingImages} products have no image.</li>}
            {lowStock.length > 0 && <li>Low stock: {lowStock.map((p) => `${p.model ?? p.title} (${p.stock})`).join(", ")}</li>}
          </ul>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        {can(user, "orders") && (
          <section className="card">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-bold">Latest orders</h2>
              <Link href="/admin/orders" className="text-sm font-semibold text-brand">
                All orders
              </Link>
            </div>
            {latest.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">No orders yet. They appear here as soon as a customer checks out.</p>
            ) : (
              <ul className="divide-y divide-line">
                {latest.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface">
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold">{o.number}</span>
                        <span className="text-xs text-muted">
                          {o.customer.name} · {o.customer.city} · {new Date(o.createdAt).toLocaleDateString("en-PK")}
                        </span>
                      </span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_TONE[o.status])}>{ORDER_STATUS_LABEL[o.status]}</span>
                      <span className="w-24 text-right text-sm font-semibold">{formatPrice(o.total)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="card p-5">
          <h2 className="font-bold">Newsletter</h2>
          <p className="mt-1 text-3xl font-bold">{subscribers.length}</p>
          <p className="text-sm text-muted">subscribers</p>
          <ul className="mt-4 space-y-1.5 text-sm">
            {subscribers
              .slice(-5)
              .reverse()
              .map((s) => (
                <li key={s.id} className="truncate text-ink-soft">
                  {s.email}
                </li>
              ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
