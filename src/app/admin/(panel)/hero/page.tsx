import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { HeroAdmin } from "@/components/admin/managers";

export const metadata = { title: "Hero & Promo Bar" };

export default async function Page() {
  await requirePage("hero_promo");
  const [slides, settings] = await Promise.all([store.list("hero"), store.getSettings()]);
  return <HeroAdmin slides={slides} settings={settings} />;
}
