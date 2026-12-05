import { store, StoreError } from "@/lib/store";
import { COLLECTION_PERMISSION, handle, parseCollection, refreshStorefront } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { assertUnique, normalizers } from "@/lib/validate";

type Ctx = { params: Promise<{ collection: string; id: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const { collection, id } = await params;
    const key = parseCollection(collection);
    await requireApi(COLLECTION_PERMISSION[key]);
    const item = await store.get(key, decodeURIComponent(id));
    if (!item) throw new StoreError("Item not found", 404);
    return item;
  });
}

/** PUT /api/admin/:collection/:id — replace an item (validated) */
export async function PUT(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { collection, id: rawId } = await params;
    const key = parseCollection(collection);
    await requireApi(COLLECTION_PERMISSION[key]);
    if (key === "subscribers") throw new StoreError("Subscribers can't be edited", 405);
    const id = decodeURIComponent(rawId);
    const existing = await store.get(key, id);
    if (!existing) throw new StoreError("Item not found", 404);
    const item = normalizers[key](await req.json(), existing as never);
    assertUnique(key, item, await store.list(key));
    const saved = await store.update(key, id, item);
    refreshStorefront();
    return saved;
  });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const { collection, id } = await params;
    const key = parseCollection(collection);
    await requireApi(COLLECTION_PERMISSION[key]);
    await store.remove(key, decodeURIComponent(id));
    refreshStorefront();
    return { ok: true };
  });
}
