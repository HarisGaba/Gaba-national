import { requirePage } from "@/lib/admin-session";
import { store } from "@/lib/store";
import { MessagesAdmin } from "@/components/admin/MessagesAdmin";

export const metadata = { title: "Messages" };

export default async function Page() {
  await requirePage("orders");
  const messages = await store.list("messages");
  return <MessagesAdmin initial={messages.sort((a, b) => b.createdAt.localeCompare(a.createdAt))} />;
}
