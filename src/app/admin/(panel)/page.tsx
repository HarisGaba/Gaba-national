import Link from "next/link";
import { redirect } from "next/navigation";
import { store } from "@/lib/store";
import { firstAllowedPath, getSessionUser } from "@/lib/admin-session";
import { getSummary } from "@/lib/analytics";
import { can } from "@/lib/permissions";
import { ORDER_STATUS_LABEL, STATUS_TONE } from "@/lib/order-labels";
import { Icon } from "@/components/ui/Icon";
import { KpiRow, SalesBreakdown, SalesOverTime } from "@/components/admin/reports";
import { SaleReadiness } from "@/components/admin/SaleReadiness";
import { PageHeader } from "@/components/admin/ui";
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

  const report = can(user, "analytics") ? await getSummary(30) : null;
  const since = Date.now() - 30 * 24 * 3600_000;
  const recentOrders = orders.filter((o) => Date.parse(o.createdAt) >= since && o.status !== "cancelled" && o.status !== "refunded");
  const stats = [
    can(user, "orders") && !report && { label: "Orders (30 days)", value: recentOrders.length, sub: `${formatPrice(recentOrders.reduce((n, o) => n + o.total, 0))} sales`, href: "/admin/orders", icon: "cart" },
    can(user, "orders") && { label: "Need action", value: orders.filter((o) => o.status === "pending" || o.status === "confirmed").length, sub: "pending / confirmed", href: "/admin/orders?status=pending", icon: "alert" },
    can(user, "products") && { label: "Products", value: products.length, sub: `${products.filter((p) => !p.available).length} sold out`, href: "/admin/products", icon: "box" },
    can(user, "page_builder") && { label: "Home sections", value: sections.filter((s) => s.enabled).length, sub: `of ${sections.length} enabled`, href: "/admin/builder", icon: "grid" },
    can(user, "categories") && { label: "Categories", value: categories.length, sub: `${categories.filter((c) => c.group === "main").length} in main nav`, href: "/admin/categories", icon: "layers" },
    can(user, "hero_promo") && { label: "Hero slides", value: hero.length, sub: `${hero.filter((h) => h.status === "active").length} active`, href: "/admin/hero", icon: "image" },
    can(user, "blogs_faqs") && { label: "Blog posts", value: posts.length, sub: `${faqs.length} FAQs`, href: "/admin/posts", icon: "book" },
  ].filter(Boolean) as { label: string; value: number; sub: string; href: string; icon: string }[];
  const latest = [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const missingImages = products.filter((p) => !p.images.length).length;
  const lowStock = products.filter((p) => typeof p.stock === "number" && p.stock > 0 && p.stock <= 3);

  return (
    <div className="space-y-3">
      <PageHeader
        title={`Welcome, ${user.name || user.username}`}
        description={report ? "The last 30 days, compared with the 30 days before." : "Changes are live on the storefront as soon as you save."}
        actions={
          <>
            {can(user, "page_builder") && (
              <Link href="/admin/builder" className="btn-outline !py-2">
                <Icon name="grid" size={16} /> Page builder
              </Link>
            )}
            {can(user, "products") && (
              <Link href="/admin/products/new" className="btn-brand !py-2">
                <Icon name="plus" size={16} /> Add product
              </Link>
            )}
          </>
        }
      />

      {report && (
        <>
          <KpiRow data={report} />
          <div className="grid gap-3 xl:grid-cols-3">
            <SalesOverTime data={report} className="xl:col-span-2" />
            <SalesBreakdown data={report} />
          </div>
        </>
      )}

      {stats.length > 0 && (
        <ul className="card grid grid-cols-2 overflow-hidden md:grid-cols-3 xl:flex">
          {stats.map((s) => (
            <li key={s.label} className="min-w-0 flex-1 shadow-[1px_1px_0_var(--color-line)]">
              <Link href={s.href} className="flex h-full items-start gap-2.5 px-4 py-3 hover:bg-surface">
                <Icon name={s.icon} size={17} className="mt-0.5 shrink-0 text-brand" />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] text-ink-soft">{s.label}</span>
                  <span className="block text-base font-bold leading-6">{s.value.toLocaleString("en-PK")}</span>
                  <span className="block truncate text-xs text-muted">{s.sub}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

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

      <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
        {can(user, "orders") && (
          <section className="card">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <h2 className="text-[13px] font-semibold">Latest orders</h2>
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
                    <Link href={`/admin/orders/${o.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface">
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

        <section className="card p-4">
          <h2 className="text-[13px] font-semibold">Newsletter</h2>
          <p className="mt-1 text-xl font-bold">{subscribers.length}</p>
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
