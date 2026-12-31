import type { Metadata } from "next";
import { hasSessionSecret } from "@/lib/auth";
import { loginAvailable } from "@/lib/admin-session";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const safeNext = next && next.startsWith("/admin") && !next.startsWith("//") ? next : "";
  const configured = hasSessionSecret() && (await loginAvailable());
  return (
    <div className="grid min-h-screen place-items-center bg-[#18181b] p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <span className="inline-block rounded bg-brand px-2 py-1 font-display text-lg font-black text-white">GNE</span>
          <h1 className="mt-3 text-xl font-bold">Gaba National Admin</h1>
          <p className="mt-1 text-sm text-muted">Sign in to manage the storefront</p>
        </div>
        {configured ? (
          <LoginForm next={safeNext} />
        ) : (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold">Admin login isn&apos;t configured yet.</p>
            <p className="mt-1">
              Set <code className="rounded bg-white px-1">ADMIN_SESSION_SECRET</code>, plus <code className="rounded bg-white px-1">ADMIN_USERNAME</code> and{" "}
              <code className="rounded bg-white px-1">ADMIN_PASSWORD</code> for the first super admin, in <code className="rounded bg-white px-1">.env.local</code>, then restart the server.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
