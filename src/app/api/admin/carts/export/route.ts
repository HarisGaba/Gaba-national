import { NextResponse } from "next/server";
import { StoreError } from "@/lib/store";
import { requireApi } from "@/lib/admin-session";
import { csv, e164pk, getCartLeads } from "@/lib/analytics";
import { formatPrice } from "@/lib/utils";

/**
 * GET ?format=facebook|full&status=abandoned&days=30
 *  facebook: Meta Custom Audience customer list (email, phone, fn, ln, ct, country, value), only leads with contact info
 *  full:     everything known about each cart, for the sales team
 */
export async function GET(req: Request) {
  try {
    await requireApi("analytics");
    const sp = new URL(req.url).searchParams;
    const days = Math.min(365, Math.max(1, Number(sp.get("days")) || 30));
    const status = sp.get("status") || "abandoned";
    const format = sp.get("format") === "full" ? "full" : "facebook";
    const leads = (await getCartLeads(days)).filter((l) => status === "all" || l.status === status);
    const date = new Date().toISOString().slice(0, 10);

    let body: string;
    if (format === "facebook") {
      const rows = leads
        .filter((l) => l.contact.phone || l.contact.email)
        .map((l) => {
          const [fn, ...ln] = (l.contact.name || "").trim().split(/\s+/);
          return [l.contact.email || "", e164pk(l.contact.phone), (fn || "").toLowerCase(), ln.join(" ").toLowerCase(), (l.city || "").toLowerCase().replace(/\s+/g, ""), "pk", Math.round(l.value)];
        });
      body = csv([["email", "phone", "fn", "ln", "ct", "country", "value"], ...rows]);
    } else {
      const rows = leads.map((l) => [
        l.cartId,
        l.status,
        new Date(l.firstSeen).toISOString(),
        new Date(l.lastActivity).toISOString(),
        l.contact.name || "",
        l.contact.phone || "",
        l.contact.email || "",
        l.city || "",
        l.items.map((i) => `${i.quantity}x ${i.model || i.title}`).join("; "),
        formatPrice(l.value),
        l.channel || "",
        l.source || "",
        l.medium || "",
        l.campaign || "",
        l.orderNumber || "",
      ]);
      body = csv([["cart_id", "status", "first_seen", "last_activity", "name", "phone", "email", "city", "items", "value", "channel", "source", "medium", "campaign", "order"], ...rows]);
    }
    return new NextResponse(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="gaba-carts-${status}-${format}-${date}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof StoreError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
