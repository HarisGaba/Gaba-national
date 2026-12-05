import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/admin-session";
import { can } from "@/lib/permissions";
import { getCustomers } from "@/lib/analytics";
import { CustomersTable } from "@/components/admin/CustomersTable";

export const metadata = { title: "Customers" };

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!can(user, "orders") && !can(user, "analytics")) redirect("/admin/forbidden?need=orders");
  return <CustomersTable customers={await getCustomers()} />;
}
