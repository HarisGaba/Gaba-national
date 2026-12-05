import { notFound } from "next/navigation";
import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { OrderDetail } from "@/components/admin/OrderDetail";
import { effectiveMode } from "@/lib/leopards";

export const metadata = { title: "Order" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("orders");
  const id = decodeURIComponent((await params).id);
  const [order, settings] = await Promise.all([store.get("orders", id), store.getSettings()]);
  if (!order) notFound();
  return <OrderDetail key={order.id} initial={order} paymentLabel={settings.checkout.payments[order.paymentMethod].label} canDelete={user.role === "super_admin"}
      courierInfo={{ mode: effectiveMode(settings.courier.leopards), trackingUrlTemplate: settings.courier.leopards.trackingUrlTemplate, defaultWeightGrams: settings.courier.leopards.defaultWeightGrams }}
    />;
}
