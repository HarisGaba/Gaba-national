import { requirePage } from "@/lib/admin-session";
import { getCartLeads } from "@/lib/analytics";
import { store } from "@/lib/store";
import { CartsTable } from "@/components/admin/CartsTable";

export const metadata = { title: "Abandoned carts" };

export default async function Page() {
  await requirePage("analytics");
  const [leads, settings] = await Promise.all([getCartLeads(30), store.getSettings()]);
  return <CartsTable initial={leads} abandonAfter={settings.analytics.abandonAfterMinutes} />;
}
