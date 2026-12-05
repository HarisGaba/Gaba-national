import { redirect } from "next/navigation";
import { getSessionUser, publicUser } from "@/lib/admin-session";
import { AccountForm } from "@/components/admin/AccountForm";

export const metadata = { title: "My account" };

export default async function AccountPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  return <AccountForm user={publicUser(user)} />;
}
