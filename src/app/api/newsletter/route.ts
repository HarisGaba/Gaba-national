import { store, StoreError } from "@/lib/store";
import { handle } from "@/lib/api";
import { uid } from "@/lib/utils";

export async function POST(req: Request) {
  return handle(async () => {
    const { email } = (await req.json()) as { email?: string };
    const clean = String(email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean) || clean.length > 200) throw new StoreError("Please enter a valid email address");
    const existing = await store.list("subscribers");
    if (!existing.some((s) => s.email === clean)) {
      await store.create("subscribers", { id: uid("sub"), email: clean, createdAt: new Date().toISOString() });
    }
    return { ok: true };
  });
}
