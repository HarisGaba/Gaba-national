"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Category, Product, ProductFlags } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { cn, discountPercent, formatPrice } from "@/lib/utils";
import { api, PageHeader, StatusBadge, useAdminUi } from "./ui";

const FLAGS: { key: keyof ProductFlags; short: string; label: string }[] = [
  { key: "bestSeller", short: "BS", label: "Best Seller" },
  { key: "featured", short: "F", label: "Featured" },
  { key: "newArrival", short: "NA", label: "New Arrival" },
];
const PAGE = 40;

export function ProductsTable({ initial, categories }: { initial: Product[]; categories: Category[] }) {
  const { toast, confirm } = useAdminUi();
  const [products, setProducts] = useState(initial);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [status, setStatus] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const names = useMemo(() => Object.fromEntries(categories.map((c) => [c.slug, c.name])), [categories]);

  const filtered = useMemo(() => {
    const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    return products
      .filter((p) => !cat || (cat === "__none" ? p.categories.length === 0 : p.categories.includes(cat)))
      .filter((p) => !status || (status === "sold-out" ? !p.available : status === "no-image" ? !p.images.length : p.status === status))
      .filter((p) => terms.every((t) => `${p.title} ${p.model ?? ""} ${p.handle}`.toLowerCase().includes(t)))
      .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
  }, [products, q, cat, status]);

  async function patch(p: Product, change: Partial<Product>, message: string) {
    const optimistic = { ...p, ...change };
    setProducts((list) => list.map((x) => (x.id === p.id ? optimistic : x)));
    try {
      const saved = await api<Product>("PUT", `/api/admin/products/${encodeURIComponent(p.id)}`, optimistic);
      setProducts((list) => list.map((x) => (x.id === p.id ? saved : x)));
      toast("success", message);
    } catch (e) {
      setProducts((list) => list.map((x) => (x.id === p.id ? p : x)));
      toast("error", (e as Error).message);
    }
  }

  async function remove(p: Product) {
    if (!(await confirm({ title: "Delete product?", message: `"${p.title}" will be removed from the store. This can't be undone.` }))) return;
    try {
      await api("DELETE", `/api/admin/products/${encodeURIComponent(p.id)}`);
      setProducts((list) => list.filter((x) => x.id !== p.id));
      toast("success", "Product deleted");
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  return (
    <div>
      <PageHeader
        title="Products"
        description={`${products.length} products. Toggle Best Seller (BS), Featured (F) and New Arrival (NA) right from the list.`}
        actions={
          <Link href="/admin/products/new" className="btn-brand">
            <Icon name="plus" size={16} /> Add product
          </Link>
        }
      />

      <div className="card mb-4 flex flex-col gap-3 p-3 md:flex-row">
        <label className="flex flex-1 items-center rounded-md border border-line px-3 focus-within:border-ink">
          <Icon name="search" size={17} className="text-muted" />
          <input value={q} onChange={(e) => (setQ(e.target.value), setLimit(PAGE))} placeholder="Search title, model or handle" className="h-10 min-w-0 flex-1 px-2 text-sm outline-none" aria-label="Search products" />
        </label>
        <select value={cat} onChange={(e) => (setCat(e.target.value), setLimit(PAGE))} className="field-input md:w-52" aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>
              {c.group === "sub" ? "— " : ""}
              {c.name}
            </option>
          ))}
          <option value="__none">Uncategorised</option>
        </select>
        <select value={status} onChange={(e) => (setStatus(e.target.value), setLimit(PAGE))} className="field-input md:w-44" aria-label="Filter by status">
          <option value="">Any status</option>
          <option value="active">Active</option>
          <option value="draft">Draft</option>
          <option value="sold-out">Sold out</option>
          <option value="no-image">Missing image</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="card py-14 text-center text-sm text-muted">No products match these filters.</div>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {filtered.slice(0, limit).map((p) => {
              const off = discountPercent(p.price, p.compareAtPrice);
              const editHref = `/admin/products/${encodeURIComponent(p.id)}`;
              return (
                <li key={p.id} className="grid grid-cols-[56px_1fr_auto] items-center gap-x-3 gap-y-2 px-3 py-3 sm:px-4 lg:grid-cols-[56px_minmax(0,2.2fr)_120px_150px_110px_90px_auto]">
                  <Link href={editHref} className="grid h-14 w-14 place-items-center overflow-hidden rounded border border-line bg-white">
                    {p.images[0] ? (
                      <img src={p.images[0].src} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <Icon name="image" size={18} className="text-muted" />
                    )}
                  </Link>
                  <div className="min-w-0">
                    <Link href={editHref} className="line-clamp-1 text-sm font-semibold hover:text-brand">
                      {p.title}
                    </Link>
                    <p className="truncate text-xs text-muted">
                      {p.model ?? "No model"} · {p.categories.map((c) => names[c] ?? c).join(", ") || "Uncategorised"}
                    </p>
                  </div>
                  <div className="text-right lg:text-left">
                    <p className="text-sm font-bold">{formatPrice(p.price)}</p>
                    {off !== null && (
                      <p className="text-xs text-muted">
                        <span className="line-through">{formatPrice(p.compareAtPrice!)}</span> <span className="font-semibold text-brand">-{off}%</span>
                      </p>
                    )}
                  </div>
                  <div className="col-span-3 flex flex-wrap items-center gap-1.5 pl-[68px] lg:col-span-1 lg:pl-0">
                    {FLAGS.map((f) => (
                      <button
                        key={f.key}
                        title={`${f.label}: click to ${p.flags[f.key] ? "remove" : "add"}`}
                        onClick={() => patch(p, { flags: { ...p.flags, [f.key]: !p.flags[f.key] } }, `${f.label} ${p.flags[f.key] ? "removed" : "added"}`)}
                        className={cn(
                          "h-7 min-w-9 rounded-full border px-2 text-[11px] font-bold transition",
                          p.flags[f.key] ? "border-brand bg-brand text-white" : "border-line text-muted hover:border-ink hover:text-ink",
                        )}
                        aria-pressed={Boolean(p.flags[f.key])}
                      >
                        {f.short}
                      </button>
                    ))}
                  </div>
                  <button
                    onClick={() => patch(p, { available: !p.available }, p.available ? "Marked sold out" : "Marked in stock")}
                    className={cn("hidden w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold lg:block", p.available ? "bg-emerald-50 text-emerald-700" : "bg-surface text-muted")}
                    title="Click to toggle stock"
                  >
                    {p.available ? (typeof p.stock === "number" ? `${p.stock} in stock` : "In stock") : "Sold out"}
                  </button>
                  <button onClick={() => patch(p, { status: p.status === "active" ? "draft" : "active" }, p.status === "active" ? "Hidden from store" : "Published")} className="hidden lg:block" title="Click to toggle">
                    <StatusBadge status={p.status} />
                  </button>
                  <div className="col-start-3 row-start-1 flex justify-end gap-1 lg:col-start-auto lg:row-start-auto">
                    <Link href={editHref} className="grid h-9 w-9 place-items-center rounded-md text-ink-soft hover:bg-surface hover:text-ink" aria-label="Edit">
                      <Icon name="edit" size={17} />
                    </Link>
                    <button onClick={() => remove(p)} className="grid h-9 w-9 place-items-center rounded-md text-ink-soft hover:bg-red-50 hover:text-red-600" aria-label="Delete">
                      <Icon name="trash" size={17} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {filtered.length > limit && (
            <button onClick={() => setLimit((l) => l + PAGE)} className="w-full border-t border-line py-3 text-sm font-semibold hover:bg-surface">
              Show more ({filtered.length - limit} remaining)
            </button>
          )}
        </div>
      )}
    </div>
  );
}
