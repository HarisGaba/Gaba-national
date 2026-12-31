import { handle } from "@/lib/api";
import { getSessionUser } from "@/lib/admin-session";
import { can } from "@/lib/permissions";
import { store, StoreError } from "@/lib/store";
import { formatPrice } from "@/lib/utils";

export interface SearchHit {
  kind: "product" | "order";
  label: string;
  detail: string;
  href: string;
}

/** GET ?q= : the admin search box. Only returns records the signed-in user may open. */
export async function GET(req: Request) {
  return handle(async () => {
    const user = await getSessionUser();
    if (!user) throw new StoreError("Not signed in", 401);
    const terms = (new URL(req.url).searchParams.get("q") || "").slice(0, 80).toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    const match = (text: string) => terms.every((t) => text.toLowerCase().includes(t));
    const [orders, products] = await Promise.all([can(user, "orders") ? store.list("orders") : [], can(user, "products") ? store.list("products") : []]);

    const orderHits: SearchHit[] = orders
      .filter((o) => match(`${o.number} ${o.customer.name} ${o.customer.phone} ${o.customer.email} ${o.customer.city} ${o.trackingNumber}`))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5)
      .map((o) => ({ kind: "order", label: o.number, detail: `${o.customer.name} · ${formatPrice(o.total)}`, href: `/admin/orders/${o.id}` }));
    const productHits: SearchHit[] = products
      .filter((p) => match(`${p.title} ${p.model ?? ""} ${p.handle}`))
      .slice(0, 6)
      .map((p) => ({ kind: "product", label: p.title, detail: `${p.model ?? "No model"} · ${formatPrice(p.price)}`, href: `/admin/products/${encodeURIComponent(p.id)}` }));
    return [...orderHits, ...productHits];
  });
}
