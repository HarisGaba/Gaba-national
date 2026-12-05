import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { OrdersTable } from "@/components/admin/OrdersTable";

export const metadata = { title: "Orders" };

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await requirePage("orders");
  const [{ status, q }, orders] = await Promise.all([searchParams, store.list("orders")]);
  return <OrdersTable orders={orders.sort((a, b) => b.createdAt.localeCompare(a.createdAt))} initialStatus={status} initialQuery={q} />;
}
