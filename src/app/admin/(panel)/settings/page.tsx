import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { MASKED_SECRET } from "@/lib/validate";

export const metadata = { title: "Site & Footer" };

export default async function Page() {
  await requirePage("site_settings");
  const settings = await store.getSettings();
  // Never ship the stored courier password to the browser.
  const safe = { ...settings, courier: { leopards: { ...settings.courier.leopards, apiPassword: settings.courier.leopards.apiPassword ? MASKED_SECRET : "" } } };
  return <SettingsForm initial={safe} env={{ leopardsKeyInEnv: Boolean(process.env.LEOPARDS_API_KEY && process.env.LEOPARDS_API_PASSWORD) }} />;
}
