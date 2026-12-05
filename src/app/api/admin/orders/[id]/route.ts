import { store, StoreError } from "@/lib/store";
import { handle } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { updateOrder, type OrderUpdateInput } from "@/lib/orders";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    await requireApi("orders");
    const order = await store.get("orders", decodeURIComponent((await params).id));
    if (!order) throw new StoreError("Order not found", 404);
    return order;
  });
}

/** PUT — update status, payment, tracking, notes and per-item fulfillment. Every change is logged in the order history. */
export async function PUT(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireApi("orders");
    return updateOrder(decodeURIComponent((await params).id), (await req.json()) as OrderUpdateInput, user.username);
  });
}

/** DELETE — super admins only; prefer Cancelled/Refunded to keep records. */
export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireApi("orders");
    if (user.role !== "super_admin") throw new StoreError("Only a super admin can delete orders. Mark it Cancelled instead.", 403);
    await store.remove("orders", decodeURIComponent((await params).id));
    return { ok: true };
  });
}
