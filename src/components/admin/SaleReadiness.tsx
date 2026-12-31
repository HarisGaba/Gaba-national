import Link from "next/link";
import { store } from "@/lib/store";
import { otpProvider, otpRequired, smtpConfigured } from "@/lib/otp";
import { verifyPassword } from "@/lib/admin-session";
import { effectiveMode } from "@/lib/leopards";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";

type Check = { ok: boolean; label: string; detail: string; href?: string; fix?: string };

/** Pre-sale checklist + low-stock watchlist for the products customers see first. */
export async function SaleReadiness() {
  const [settings, products, sections, users] = await Promise.all([store.getSettings(), store.list("products"), store.list("sections"), store.list("users")]);
  const live = products.filter((p) => p.status !== "draft");

  // Products on the homepage / promoted: best sellers, featured, new, and homepage category rows.
  const promotedCats = new Set(sections.filter((s) => s.enabled && s.type === "products" && s.config.source === "category").map((s) => s.config.categorySlug));
  const promoted = live.filter((p) => p.flags.bestSeller || p.flags.featured || p.flags.newArrival);
  const watch = promoted
    .filter((p) => !p.available || (typeof p.stock === "number" && p.stock <= 5))
    .sort((a, b) => Number(a.available) - Number(b.available) || (a.stock ?? 999) - (b.stock ?? 999));
  const lowElsewhere = live.filter((p) => !promoted.includes(p) && typeof p.stock === "number" && p.stock > 0 && p.stock <= 3 && p.categories.some((c) => promotedCats.has(c)));
  const untracked = promoted.filter((p) => p.available && typeof p.stock !== "number").length;
  const noPrice = live.filter((p) => !(p.price > 0)).length;

  const provider = otpProvider();
  const prod = process.env.NODE_ENV === "production";
  const superNoEmail = users.filter((u) => u.active && u.role === "super_admin" && !u.email).map((u) => u.username);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "";
  const courierMode = effectiveMode(settings.courier.leopards);

  // Flag super admins still using the shared test password.
  const testPassword: string[] = [];
  for (const u of users.filter((x) => x.active && x.role === "super_admin")) {
    if (await verifyPassword("admin@123", u.passwordHash)) testPassword.push(u.email || u.username);
  }

  const checks: Check[] = [
    {
      ok: testPassword.length === 0,
      label: "Admin passwords",
      detail: testPassword.length ? `${testPassword.join(", ")} still use the test password admin@123` : "No super admin uses the test password",
      href: "/admin/account",
      fix: "Change password",
    },
    {
      ok: Boolean(settings.tracking.facebookPixelId),
      label: "Facebook Pixel",
      detail: settings.tracking.facebookPixelId ? `On (ID ${settings.tracking.facebookPixelId})` : "Off: ad spend can't be measured or retargeted",
      href: "/admin/settings",
      fix: "Add Pixel ID",
    },
    {
      // Sign-in is password-only (plus lockout); the Admin recovers access with an emailed code.
      ok: superNoEmail.length === 0 && (!prod || (provider === "smtp" && smtpConfigured())),
      label: "Admin password recovery",
      detail: superNoEmail.length
        ? `${superNoEmail.join(", ")} has no email, so Forgot password can't reach them`
        : provider === "smtp" && smtpConfigured()
          ? `Forgot-password codes are emailed${otpRequired() ? " · login codes required for everyone" : ""}`
          : `Forgot-password codes go to the server log${prod ? ": set SMTP_* so the Admin receives them by email" : " (fine for local testing)"}`,
      href: "/admin/account",
      fix: "Set up",
    },
    {
      ok: courierMode === "live",
      label: "Leopard Courier",
      detail: courierMode === "live" ? "Live bookings" : "Mock mode: bookings are simulated",
      href: "/admin/settings",
      fix: "Add API keys",
    },
    {
      ok: (process.env.ADMIN_SESSION_SECRET || "").length >= 32,
      label: "Session secret",
      detail: (process.env.ADMIN_SESSION_SECRET || "").length >= 32 ? "Strong" : "ADMIN_SESSION_SECRET is missing or shorter than 32 characters",
    },
    {
      ok: /^https:\/\//.test(siteUrl),
      label: "Public site URL",
      detail: siteUrl ? siteUrl : "NEXT_PUBLIC_SITE_URL not set: sitemap and share previews use localhost",
    },
    {
      ok: noPrice === 0,
      label: "Prices",
      detail: noPrice ? `${noPrice} live product(s) have no price ("Price on request")` : "Every live product has a price",
      href: "/admin/products",
      fix: "Fix prices",
    },
  ];
  const ready = checks.filter((c) => c.ok).length;

  return (
    <section className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="flex items-center gap-2 text-[13px] font-semibold">
          <Icon name="bolt" size={18} className="text-brand" /> Sale readiness
        </h2>
        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", ready === checks.length && !watch.length ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")}>
          {ready}/{checks.length} checks OK · {watch.length} stock alert{watch.length === 1 ? "" : "s"}
        </span>
      </div>
      <div className="grid gap-6 p-4 lg:grid-cols-2">
        <ul className="space-y-2.5">
          {checks.map((c) => (
            <li key={c.label} className="flex items-start gap-2.5 text-[13px]">
              <span className={cn("mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full", c.ok ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800")} aria-label={c.ok ? "OK" : "Needs attention"}>
                <Icon name={c.ok ? "check" : "alert"} size={13} strokeWidth={2.4} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{c.label}</span> <span className="text-muted">· {c.detail}</span>
              </span>
              {!c.ok && c.href && (
                <Link href={c.href} className="shrink-0 text-xs font-semibold text-brand hover:underline">
                  {c.fix ?? "Fix"}
                </Link>
              )}
            </li>
          ))}
        </ul>
        <div>
          <p className="mb-2 text-sm font-semibold">Promoted products to restock</p>
          {watch.length === 0 ? (
            <p className="text-sm text-muted">No best seller, featured or new product is sold out or under 6 in stock.</p>
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line">
              {watch.slice(0, 8).map((p) => (
                <li key={p.id}>
                  <Link href={`/admin/products/${encodeURIComponent(p.id)}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm hover:bg-surface">
                    <span className="min-w-0 truncate">{p.model || p.title}</span>
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", p.available ? "bg-amber-50 text-amber-800" : "bg-red-50 text-red-700")}>
                      {p.available ? `${p.stock} left` : "Sold out"}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {lowElsewhere.length > 0 && <p className="mt-2 text-xs text-muted">Also low in homepage categories: {lowElsewhere.slice(0, 6).map((p) => `${p.model ?? p.title} (${p.stock})`).join(", ")}</p>}
          {untracked > 0 && (
            <p className="mt-2 text-xs text-muted">
              {untracked} promoted product{untracked === 1 ? " has" : "s have"} no stock count. Set &ldquo;Stock quantity&rdquo; so they sell out automatically instead of overselling.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
