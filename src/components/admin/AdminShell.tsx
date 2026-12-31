"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Permission, PublicAdminUser } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { can } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { AdminSearch } from "./AdminSearch";
import { AdminUiProvider } from "./ui";

type NavItem = { href: string; label: string; icon: string; perm: Permission; count?: "orders" | "messages" };
const NAV: { title?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/admin", label: "Home", icon: "home", perm: "dashboard" },
      { href: "/admin/orders", label: "Orders", icon: "cart", perm: "orders", count: "orders" },
      { href: "/admin/products", label: "Products", icon: "box", perm: "products" },
      { href: "/admin/categories", label: "Categories", icon: "layers", perm: "categories" },
      { href: "/admin/customers", label: "Customers", icon: "user", perm: "orders" },
      { href: "/admin/messages", label: "Messages", icon: "mail", perm: "orders", count: "messages" },
      { href: "/admin/analytics", label: "Analytics", icon: "chart", perm: "analytics" },
      { href: "/admin/carts", label: "Abandoned Carts", icon: "tag", perm: "analytics" },
    ],
  },
  {
    title: "Online store",
    items: [
      { href: "/admin/builder", label: "Page Builder", icon: "grid", perm: "page_builder" },
      { href: "/admin/hero", label: "Hero & Promo Bar", icon: "image", perm: "hero_promo" },
      { href: "/admin/posts", label: "Blog & Guides", icon: "book", perm: "blogs_faqs" },
      { href: "/admin/faqs", label: "FAQs", icon: "help", perm: "blogs_faqs" },
      { href: "/admin/reviews", label: "Reviews", icon: "star", perm: "blogs_faqs" },
    ],
  },
  {
    title: "Settings",
    items: [
      { href: "/admin/settings", label: "Site & Checkout", icon: "settings", perm: "site_settings" },
      { href: "/admin/users", label: "Users & Roles", icon: "users", perm: "users" },
    ],
  },
];

/** Top-bar dropdown: closes on outside click, Escape and navigation. */
function Menu({ label, trigger, children }: { label: string; trigger: React.ReactNode; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={label} title={label} className="flex h-9 min-w-9 items-center justify-center gap-2 rounded-lg px-1.5 text-white/80 transition hover:bg-white/10 hover:text-white">
        {trigger}
      </button>
      {open && <div className="absolute right-0 top-11 w-64 animate-fade-in rounded-xl bg-white p-1.5 text-sm text-ink shadow-[0_0_0_1px_rgb(0_0_0/0.06),0_12px_32px_rgb(0_0_0/0.18)]">{children}</div>}
    </div>
  );
}
const menuRow = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left hover:bg-surface";

export function AdminShell({ children, brandName, user, pendingOrders, newMessages }: { children: React.ReactNode; brandName: string; user: PublicAdminUser; pendingOrders: number; newMessages: number }) {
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
  const groups = NAV.map((g) => ({ ...g, items: g.items.filter((n) => can(user, n.perm)) })).filter((g) => g.items.length);
  const counts = { orders: pendingOrders, messages: newMessages };
  const alerts = can(user, "orders") ? pendingOrders + newMessages : 0;
  const name = user.name || user.username;
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const logo = (
    <Link href="/admin" className="flex min-w-0 items-center gap-2.5">
      <span className="rounded-md bg-brand px-1.5 py-0.5 font-display text-sm font-black text-white">GNE</span>
      <span className="hidden truncate font-semibold text-white min-[420px]:block">{brandName}</span>
    </Link>
  );

  // Scrolls on short screens but never shows a scrollbar.
  const nav = (touch: boolean) => (
    <nav className="no-scrollbar flex-1 overflow-y-auto overscroll-contain px-2.5 py-3" aria-label="Admin">
      {groups.map((g, gi) => (
        <div key={g.title ?? "main"} className={cn(gi > 0 && "mt-3")}>
          {g.title && <p className="px-2.5 pb-1 text-xs font-medium text-muted">{g.title}</p>}
          {g.items.map((item) => {
            const active = isActive(item.href);
            const n = item.count ? counts[item.count] : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors",
                  touch ? "h-11 text-sm" : "h-7",
                  active ? "bg-white font-semibold text-ink shadow-[0_1px_2px_rgb(0_0_0/0.1)]" : "font-medium text-ink-soft hover:bg-black/5 hover:text-ink",
                )}
              >
                <Icon name={item.icon} size={17} className={active ? "text-brand" : undefined} />
                <span className="flex-1 truncate">{item.label}</span>
                {n > 0 && <span className="rounded-md bg-black/10 px-1.5 text-[11px] font-semibold leading-[18px] text-ink">{n}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="admin-ui min-h-screen bg-[#f1f1f2]">
      <AdminUiProvider>
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 bg-[#161617] px-3 sm:gap-4 sm:px-4">
          <button onClick={() => setOpen(true)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-white hover:bg-white/10 lg:hidden" aria-label="Open admin menu">
            <Icon name="menu" size={21} />
          </button>
          <div className="shrink-0 lg:w-52">{logo}</div>
          <div className="flex flex-1 justify-end sm:justify-center">
            <AdminSearch pages={groups.flatMap((g) => g.items)} />
          </div>
          <div className="flex shrink-0 items-center gap-1 lg:w-52 lg:justify-end">
            <a href="/" target="_blank" className="hidden h-9 w-9 place-items-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white sm:grid" aria-label="View storefront" title="View storefront">
              <Icon name="external" size={18} />
            </a>
            {can(user, "orders") && (
              <Menu
                label={alerts ? `Notifications: ${alerts} new` : "Notifications"}
                trigger={
                  <span className="relative">
                    <Icon name="bell" size={19} />
                    {alerts > 0 && <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-brand px-1 text-center text-[10px] font-bold leading-4 text-white">{alerts > 99 ? "99+" : alerts}</span>}
                  </span>
                }
              >
                {pendingOrders > 0 && (
                  <Link href="/admin/orders?status=pending" className={menuRow}>
                    <Icon name="cart" size={17} className="text-brand" /> {pendingOrders} pending order{pendingOrders === 1 ? "" : "s"}
                  </Link>
                )}
                {newMessages > 0 && (
                  <Link href="/admin/messages" className={menuRow}>
                    <Icon name="mail" size={17} className="text-brand" /> {newMessages} new message{newMessages === 1 ? "" : "s"}
                  </Link>
                )}
                {alerts === 0 && <p className="px-2.5 py-4 text-center text-muted">You’re all caught up.</p>}
              </Menu>
            )}
            <Menu label="Your account" trigger={<span className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-[11px] font-bold text-white">{initials}</span>}>
              <div className="mb-1 border-b border-line px-2.5 pb-2.5 pt-1.5">
                <p className="truncate font-semibold">{name}</p>
                <p className="truncate text-xs text-muted">{user.role === "super_admin" ? "Super admin" : "Staff"}{user.email ? ` · ${user.email}` : ""}</p>
              </div>
              <Link href="/admin/account" className={menuRow}>
                <Icon name="shield" size={17} /> My account
              </Link>
              <a href="/" target="_blank" className={menuRow}>
                <Icon name="external" size={17} /> View storefront
              </a>
              <button onClick={logout} className={menuRow}>
                <Icon name="logout" size={17} /> Sign out
              </button>
            </Menu>
          </div>
        </header>

        <aside className="fixed bottom-0 left-0 top-14 z-30 hidden w-60 flex-col bg-[#e9e9eb] lg:flex">{nav(false)}</aside>
        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-[#e9e9eb]">
              <div className="flex h-14 shrink-0 items-center justify-between bg-[#161617] px-4 text-white">
                <span className="font-semibold">Menu</span>
                <button onClick={() => setOpen(false)} aria-label="Close menu" className="grid h-9 w-9 place-items-center">
                  <Icon name="close" size={20} />
                </button>
              </div>
              {nav(true)}
            </aside>
          </div>
        )}

        <main className="p-4 sm:p-6 lg:pl-[calc(15rem+1.5rem)]">
          <div className="mx-auto max-w-[1280px]">{children}</div>
        </main>
      </AdminUiProvider>
    </div>
  );
}
