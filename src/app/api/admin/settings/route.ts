import { store } from "@/lib/store";
import { handle, readJson, refreshStorefront } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { MASKED_SECRET, normalizeCourier, normalizeSettings } from "@/lib/validate";
import type { SiteSettings } from "@/types/catalog";

/** Never send stored secrets to the browser. */
function masked(s: SiteSettings): SiteSettings {
  return { ...s, courier: { leopards: { ...s.courier.leopards, apiPassword: s.courier.leopards.apiPassword ? MASKED_SECRET : "" } } };
}

export async function GET() {
  return handle(async () => {
    await requireApi("site_settings");
    return masked(await store.getSettings());
  });
}

export async function PUT(req: Request) {
  return handle(async () => {
    await requireApi("site_settings");
    const body = await readJson(req, 200_000);
    const current = await store.getSettings();
    const next = normalizeSettings(body);
    next.courier = normalizeCourier((body as { courier?: unknown }).courier, current.courier);
    const saved = await store.saveSettings(next);
    refreshStorefront();
    return masked(saved);
  });
}
