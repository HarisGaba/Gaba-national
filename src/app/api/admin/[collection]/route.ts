import { store, StoreError } from "@/lib/store";
import { COLLECTION_PERMISSION, handle, parseCollection, refreshStorefront } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { assertUnique, normalizers } from "@/lib/validate";

type Ctx = { params: Promise<{ collection: string }> };

/** GET /api/admin/:collection — list items */
export async function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const key = parseCollection((await params).collection);
    await requireApi(COLLECTION_PERMISSION[key]);
    return store.list(key);
  });
}

/** POST /api/admin/:collection — create an item */
export async function POST(req: Request, { params }: Ctx) {
  return handle(async () => {
    const key = parseCollection((await params).collection);
    await requireApi(COLLECTION_PERMISSION[key]);
    if (key === "subscribers") throw new StoreError("Subscribers are added from the storefront form", 405);
    const all = await store.list(key);
    const item = normalizers[key](await req.json(), null);
    if ("order" in item) (item as { order: number }).order = all.length;
    assertUnique(key, item, all);
    const created = await store.create(key, item);
    refreshStorefront();
    return created;
  });
}

/** PATCH /api/admin/:collection — reorder with { ids: string[] } */
export async function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const key = parseCollection((await params).collection);
    await requireApi(COLLECTION_PERMISSION[key]);
    const body = (await req.json()) as { ids?: unknown };
    if (!Array.isArray(body.ids)) throw new StoreError("Expected { ids: string[] }");
    const result = await store.reorder(key, body.ids.map(String));
    refreshStorefront();
    return result;
  });
}
