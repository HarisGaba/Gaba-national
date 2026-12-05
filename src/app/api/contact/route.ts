import { store, StoreError } from "@/lib/store";
import { clientIp, handle, rateLimit, readJson } from "@/lib/api";
import { uid } from "@/lib/utils";

/** Public contact form → /admin → Messages. */
export async function POST(req: Request) {
  return handle(async () => {
    rateLimit(`contact:${clientIp(req)}`, 5, 10 * 60_000);
    const b = await readJson<Record<string, unknown>>(req, 8_000);
    if (b.website) throw new StoreError("Your message couldn't be sent.", 400);
    if (Number(b.startedAt) > 0 && Date.now() - Number(b.startedAt) < 2_500) throw new StoreError("Please take a moment to check your message, then send again.", 400);
    const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
    const name = s(b.name, 80);
    const phone = s(b.phone, 20);
    const email = s(b.email, 120).toLowerCase();
    const message = s(b.message, 3000);
    if (name.length < 2) throw new StoreError("Please enter your name");
    if (message.length < 5) throw new StoreError("Please write a message");
    if (!phone && !email) throw new StoreError("Please add a phone number or email so we can reply");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new StoreError("Please enter a valid email address");
    await store.create("messages", { id: uid("msg"), name, phone, email, message, status: "new", createdAt: new Date().toISOString() });
    return { ok: true };
  });
}
