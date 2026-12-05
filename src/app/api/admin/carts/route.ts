import { handle } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { getCartLeads } from "@/lib/analytics";

/** GET ?days=30&status=abandoned — add-to-cart leads. */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApi("analytics");
    const sp = new URL(req.url).searchParams;
    const days = Math.min(365, Math.max(1, Number(sp.get("days")) || 30));
    const status = sp.get("status");
    const leads = await getCartLeads(days);
    return status ? leads.filter((l) => l.status === status) : leads;
  });
}
