import { store } from "@/lib/store";
import { handle, refreshStorefront } from "@/lib/api";
import { requireApi } from "@/lib/admin-session";
import { normalizeSettings } from "@/lib/validate";

/** Announcement bar + feature banner only, so Hero & Promo editors don't need full Site Settings access. */
export async function PUT(req: Request) {
  return handle(async () => {
    await requireApi("hero_promo");
    const body = (await req.json()) as { announcements?: unknown; featureBanner?: unknown };
    const current = await store.getSettings();
    // Run the merged object through the normal validator so the same rules apply.
    const next = normalizeSettings({ ...current, announcements: body.announcements, featureBanner: body.featureBanner });
    const saved = await store.saveSettings({ ...current, announcements: next.announcements, featureBanner: next.featureBanner });
    refreshStorefront();
    return { announcements: saved.announcements, featureBanner: saved.featureBanner };
  });
}
