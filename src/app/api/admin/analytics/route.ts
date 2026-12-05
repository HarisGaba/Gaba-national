import { handle } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { getSummary } from "@/lib/analytics";

/** GET ?days=30 — traffic, sources, cities, conversion and revenue. */
export async function GET(req: Request) {
  return handle(async () => {
    await requireApi("analytics");
    const days = Math.min(365, Math.max(1, Number(new URL(req.url).searchParams.get("days")) || 30));
    return getSummary(days);
  });
}
