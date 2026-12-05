import { NextResponse } from "next/server";
import { StoreError } from "@/lib/store";
import { requireApi } from "@/lib/admin-session";
import { csv, e164pk, getCustomers } from "@/lib/analytics";

/** GET ?format=facebook|full — customer list built from orders (Meta customer-list format, or full). */
export async function GET(req: Request) {
  try {
    await requireApi(["orders", "analytics"]);
    const format = new URL(req.url).searchParams.get("format") === "facebook" ? "facebook" : "full";
    const customers = await getCustomers();
    const body =
      format === "facebook"
        ? csv([
            ["email", "phone", "fn", "ln", "ct", "country", "value"],
            ...customers.map((c) => {
              const [fn, ...ln] = c.name.trim().split(/\s+/);
              return [c.email, e164pk(c.phone), (fn || "").toLowerCase(), ln.join(" ").toLowerCase(), c.city.toLowerCase().replace(/\s+/g, ""), "pk", Math.round(c.totalSpent)];
            }),
          ])
        : csv([
            ["name", "phone", "email", "city", "orders", "total_spent_pkr", "first_order", "last_order", "last_order_number"],
            ...customers.map((c) => [c.name, c.phone, c.email, c.city, c.orders, Math.round(c.totalSpent), c.firstOrder, c.lastOrder, c.lastOrderNumber]),
          ]);
    return new NextResponse(body, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="gaba-customers-${format}-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof StoreError) return NextResponse.json({ error: err.message }, { status: err.status });
    throw err;
  }
}
