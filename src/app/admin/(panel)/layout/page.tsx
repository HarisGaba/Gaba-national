import { redirect } from "next/navigation";

/** Old address of the Page Builder. */
export default function Page() {
  redirect("/admin/builder");
}
