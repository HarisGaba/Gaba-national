import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser, publicUser } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // Middleware checks the cookie signature; this checks the user still exists, is active and the session is current.
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  const [settings, orders, messages] = await Promise.all([store.getSettings(), store.list("orders"), store.list("messages")]);
  return (
    <AdminShell
      brandName={settings.brand.name}
      user={publicUser(user)}
      pendingOrders={orders.filter((o) => o.status === "pending").length}
      newMessages={messages.filter((m) => m.status === "new").length}
    >
      {children}
    </AdminShell>
  );
}
