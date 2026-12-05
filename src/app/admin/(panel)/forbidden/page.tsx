import Link from "next/link";
import { redirect } from "next/navigation";
import { firstAllowedPath, getSessionUser } from "@/lib/admin-session";
import { PERMISSION_INFO } from "@/lib/permissions";
import { PERMISSIONS, type Permission } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";

export const metadata = { title: "No access" };

export default async function Forbidden({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  const { need } = await searchParams;
  const info = PERMISSIONS.includes(need as Permission) ? PERMISSION_INFO[need as Permission] : null;
  const home = firstAllowedPath(user);
  return (
    <div className="card mx-auto max-w-lg p-8 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-red-50 text-red-600">
        <Icon name="shield" size={26} />
      </span>
      <h1 className="mt-4 text-xl font-bold">You don&apos;t have access to {info ? info.label : "this page"}</h1>
      <p className="mt-2 text-sm text-muted">Ask a super admin to add the &ldquo;{info?.label ?? need}&rdquo; permission to your account under Users &amp; Roles.</p>
      {home && (
        <Link href={home} className="btn-brand mt-6">
          Go to my admin home
        </Link>
      )}
    </div>
  );
}
