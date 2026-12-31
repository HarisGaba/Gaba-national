"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Permission, PublicAdminUser } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { AdminUiProvider } from "./ui";

const NAV: { href: string; label: string; icon: string; perm: Permission; match?: string[] }[] = [
  { href: "/admin", label: "Dashboard", icon: "home", perm: "dashboard" },
  { href: "/admin/orders", label: "Orders", icon: "cart", perm: "orders" },
  { href: "/admin/customers", label: "Customers", icon: "user", perm: "orders" },
  { href: "/admin/messages", label: "Messages", icon: "mail", perm: "orders" },
  { href: "/admin/analytics", label: "Analytics", icon: "bolt", perm: "analytics" },
  { href: "/admin/carts", label: "Abandoned Carts", icon: "tag", perm: "analytics" },
  { href: "/admin/builder", label: "Page Builder", icon: "grid", perm: "page_builder" },
  { href: "/admin/hero", label: "Hero & Promo Bar", icon: "image", perm: "hero_promo" },
  { href: "/admin/products", label: "Products", icon: "box", perm: "products" },
  { href: "/admin/categories", label: "Categories", icon: "layers", perm: "categories" },
  { href: "/admin/posts", label: "Blog & Guides", icon: "book", perm: "blogs_faqs" },
  { href: "/admin/faqs", label: "FAQs", icon: "help", perm: "blogs_faqs" },
  { href: "/admin/reviews", label: "Reviews", icon: "star", perm: "blogs_faqs" },
  { href: "/admin/settings", label: "Site & Checkout", icon: "settings", perm: "site_settings" },
  { href: "/admin/users", label: "Users & Roles", icon: "user", perm: "users" },
];

export function AdminShell({ children, brandName, user, pendingOrders }: { children: React.ReactNode; brandName: string; user: PublicAdminUser; pendingOrders: number }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  const items = NAV.filter((n) => can(user, n.perm));

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3" aria-label="Admin">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className={cn(
            "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition",
            isActive(item.href) ? "bg-brand text-white" : "text-white/75 hover:bg-white/10 hover:text-white",
          )}
          aria-current={isActive(item.href) ? "page" : undefined}
        >
          <Icon name={item.icon} size={18} /> <span className="flex-1">{item.label}</span>
          {item.perm === "orders" && pendingOrders > 0 && (
            <span className="rounded-full bg-white px-1.5 py-px text-[11px] font-bold text-brand" title={`${pendingOrders} pending`}>
              {pendingOrders}
            </span>
          )}
        </Link>
      ))}
      <div className="mt-auto space-y-0.5 border-t border-white/10 pt-3">
        <Link href="/admin/account" className={cn("flex items-center gap-3 rounded-md px-3 py-2.5 text-sm", isActive("/admin/account") ? "bg-white/15 text-white" : "text-white/75 hover:bg-white/10 hover:text-white")}>
          <Icon name="shield" size={18} /> My account
        </Link>
        <a href="/" target="_blank" className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm text-white/75 hover:bg-white/10 hover:text-white">
          <Icon name="external" size={18} /> View storefront
        </a>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-sm text-white/75 hover:bg-white/10 hover:text-white">
          <Icon name="logout" size={18} /> Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <AdminUiProvider>
      <div className="min-h-screen bg-[#f4f5f7] lg:pl-64">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-[#18181b] lg:flex">
          <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
            <span className="rounded bg-brand px-1.5 py-0.5 font-display text-sm font-black text-white">GNE</span>
            <span className="font-semibold text-white">{brandName} Admin</span>
          </div>
          {nav}
        </aside>

        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-white px-4 lg:hidden">
          <button onClick={() => setOpen(true)} className="-ml-1 grid h-10 w-10 place-items-center" aria-label="Open admin menu">
            <Icon name="menu" size={22} />
          </button>
          <span className="font-semibold">{brandName} Admin</span>
        </header>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-64 flex-col bg-[#18181b]">
              <div className="flex h-14 items-center justify-between border-b border-white/10 px-4 text-white">
                <span className="font-semibold">Menu</span>
                <button onClick={() => setOpen(false)} aria-label="Close menu" className="grid h-9 w-9 place-items-center">
                  <Icon name="close" size={20} />
                </button>
              </div>
              {nav}
            </aside>
          </div>
        )}

        <div className="hidden h-16 items-center justify-end gap-2 border-b border-line bg-white px-8 text-sm text-muted lg:flex">
          Signed in as <span className="font-semibold text-ink">{user.name || user.username}</span>
          <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", user.role === "super_admin" ? "bg-brand/10 text-brand" : "bg-surface text-ink-soft")}>
            {user.role === "super_admin" ? "Super admin" : "Staff"}
          </span>
        </div>
        <main className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </AdminUiProvider>
  );
}
