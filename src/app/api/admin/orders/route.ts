import { store } from "@/lib/store";
import { handle } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";

/** GET /api/admin/orders — newest first */
export async function GET() {
  return handle(async () => {
    await requireApi("orders");
    return (await store.list("orders")).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  });
}
