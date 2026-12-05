import { requirePage } from "@/lib/admin-session";
import { getSummary } from "@/lib/analytics";
import { AnalyticsDashboard } from "@/components/admin/AnalyticsDashboard";

export const metadata = { title: "Analytics" };

export default async function Page() {
  await requirePage("analytics");
  return <AnalyticsDashboard initial={await getSummary(30)} />;
}
