import { requirePage, publicUser } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { UsersAdmin } from "@/components/admin/UsersAdmin";

export const metadata = { title: "Users & Roles" };

export default async function Page() {
  const me = await requirePage("users");
  const users = (await store.list("users")).map(publicUser);
  return <UsersAdmin initial={users} me={publicUser(me)} />;
}
