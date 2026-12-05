import type { AdminUser, Permission, PublicAdminUser } from "@/types/catalog";

/** What each permission unlocks. Shared by the admin UI (nav) and the server (checks). */
export const PERMISSION_INFO: Record<Permission, { label: string; description: string; path: string }> = {
  dashboard: { label: "Dashboard", description: "Overview stats and newsletter sign-ups", path: "/admin" },
  page_builder: { label: "Page Builder", description: "Page Builder: homepage, product/category/blog templates, About, Contact and policy pages", path: "/admin/builder" },
  hero_promo: { label: "Hero & Promo Bar", description: "Hero slides, announcement bar, feature banner", path: "/admin/hero" },
  products: { label: "Products", description: "Add, edit, delete products, prices and stock", path: "/admin/products" },
  categories: { label: "Categories", description: "Category menu, icons and images", path: "/admin/categories" },
  orders: { label: "Orders & Shipping", description: "Orders, item tracking, Leopard Courier bookings, customers", path: "/admin/orders" },
  analytics: { label: "Analytics & Carts", description: "Traffic sources, cities, conversion, abandoned-cart leads and CSV exports", path: "/admin/analytics" },
  blogs_faqs: { label: "Blog, FAQs & Reviews", description: "Guides, blog posts, FAQs and customer reviews", path: "/admin/posts" },
  site_settings: { label: "Site Settings", description: "Brand, contact, footer, checkout and payments", path: "/admin/settings" },
  users: { label: "Users & Roles", description: "Admin accounts and their permissions", path: "/admin/users" },
};

export const ROLE_PRESETS: { name: string; permissions: Permission[] }[] = [
  { name: "Order Manager", permissions: ["dashboard", "orders"] },
  { name: "Marketing", permissions: ["dashboard", "analytics", "hero_promo", "page_builder"] },
  { name: "Catalog Manager", permissions: ["dashboard", "products", "categories"] },
  { name: "Content Editor", permissions: ["dashboard", "page_builder", "hero_promo", "blogs_faqs"] },
  { name: "Store Manager", permissions: ["dashboard", "page_builder", "hero_promo", "products", "categories", "orders", "blogs_faqs"] },
];

export function can(user: Pick<AdminUser, "role" | "permissions"> | PublicAdminUser | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  return user.role === "super_admin" || user.permissions.includes(permission);
}
