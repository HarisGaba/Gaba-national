import { store, StoreError } from "@/lib/store";
import { handle, readJson } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";

/** PUT { status: "recovered" | "abandoned" | "auto", note } — override a cart lead's status. */
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireApi("analytics");
    const id = decodeURIComponent((await params).id);
    if (!/^[a-z0-9-]{8,64}$/i.test(id)) throw new StoreError("Unknown cart", 404);
    const body = await readJson<{ status?: string; note?: string }>(req, 2_000);
    const status = body.status;
    if (status !== "recovered" && status !== "abandoned" && status !== "auto") throw new StoreError("Status must be recovered, abandoned or auto");
    await store.transaction("cartFlags", (items) => {
      const rest = items.filter((f) => f.id !== id);
      if (status === "auto") return { items: rest, result: null };
      return { items: [...rest, { id, status, note: String(body.note || "").slice(0, 500), by: user.username, at: new Date().toISOString() }], result: null };
    });
    return { ok: true };
  });
}
