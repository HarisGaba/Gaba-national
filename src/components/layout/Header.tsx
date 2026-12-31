"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Category } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { SmartImage } from "@/components/ui/SmartImage";
import { useScrollLock, useStore } from "@/components/cart/StoreProvider";
import { cn, formatPrice } from "@/lib/utils";

export interface SearchItem {
  handle: string;
  title: string;
  model: string | null;
  price: number;
  image: string | null;
  categoryNames: string[];
}

export function searchItems(items: SearchItem[], q: string): SearchItem[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  return items.filter((p) => {
    const hay = `${p.title} ${p.model ?? ""} ${p.categoryNames.join(" ")}`.toLowerCase();
    return terms.every((t) => hay.includes(t));
  });
}

interface NavCategory extends Category {
  children: Category[];
}

export function Header({
  brandName,
  logo,
  phone,
  nav,
}: {
  brandName: string;
  logo: string;
  phone?: string;
  nav: NavCategory[];
}) {
  const { count, openCart } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  useScrollLock(menuOpen);
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="container-page flex h-[68px] items-center gap-3 lg:h-20 lg:gap-8">
        <button className="-ml-2 grid h-10 w-10 place-items-center lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu">
          <Icon name="menu" size={22} />
        </button>
        <Link href="/" className="shrink-0" aria-label={`${brandName} home`}>
          {logo ? (
            <SmartImage src={logo} alt={`${brandName} logo`} sizes="167px" width={300} height={72} priority className="h-8 w-auto lg:h-10" />
          ) : (
            <span className="font-display text-2xl font-black text-brand">{brandName}</span>
          )}
        </Link>

        <div className="hidden flex-1 lg:block">
          <SearchBox />
        </div>

        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          {phone && (
            <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="mr-2 hidden items-center gap-2 xl:flex">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-surface text-brand">
                <Icon name="headset" size={19} />
              </span>
              <span className="leading-tight">
                <span className="block text-[11px] text-muted">Customer care</span>
                <span className="text-sm font-bold">{phone}</span>
              </span>
            </a>
          )}
          <Link href="/track" className="grid h-10 w-10 place-items-center rounded-full hover:bg-surface" aria-label="Track your order" title="Track your order">
            <Icon name="truck" size={21} />
          </Link>
          <button onClick={openCart} className="relative grid h-10 w-10 place-items-center rounded-full hover:bg-surface" aria-label={`Open cart, ${count} items`}>
            <Icon name="cart" size={22} />
            {count > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{count}</span>
            )}
          </button>
        </div>
      </div>

      <div className="container-page pb-3 lg:hidden">
        <SearchBox />
      </div>

      {/* Category navigation */}
      <nav className="hidden border-t border-line bg-white lg:block" aria-label="Categories">
        <ul className="container-page flex items-center justify-between gap-0 xl:justify-start xl:gap-1">
          <li>
            <Link href="/shop" className="flex items-center gap-1.5 whitespace-nowrap px-2 py-3 text-[12px] font-semibold uppercase tracking-normal hover:text-brand xl:px-3 xl:text-[13px] xl:tracking-wide">
              <Icon name="grid" size={16} /> All<span className="hidden xl:inline">&nbsp;Products</span>
            </Link>
          </li>
          {nav.map((c, idx) => (
            <li key={c.id} className="group relative">
              <Link
                href={`/collections/${c.slug}`}
                className={cn(
                  "flex items-center gap-1 whitespace-nowrap px-2 py-3 text-[12px] font-semibold uppercase tracking-normal hover:text-brand xl:px-3 xl:text-[13px] xl:tracking-wide",
                  c.icon === "sale" && "text-brand",
                  pathname === `/collections/${c.slug}` && "text-brand",
                )}
              >
                {c.name}
                {c.children.length > 0 && <Icon name="chevron-down" size={14} />}
              </Link>
              {c.children.length > 0 && (
                <div className={cn("invisible absolute top-full z-50", idx >= nav.length / 2 ? "right-0" : "left-0", " min-w-56 translate-y-1 rounded-b-lg border border-line bg-white p-2 opacity-0 shadow-xl transition group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100")}>
                  {c.children.map((s) => (
                    <Link key={s.id} href={`/collections/${s.slug}`} className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm hover:bg-surface hover:text-brand">
                      <Icon name={s.icon} size={17} className="text-muted" /> {s.name}
                    </Link>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      </nav>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade-in bg-black/50" onClick={() => setMenuOpen(false)} />
          <div className="absolute left-0 top-0 flex h-full w-[86%] max-w-sm flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="font-display font-bold">Shop by category</span>
              <button onClick={() => setMenuOpen(false)} className="grid h-9 w-9 place-items-center" aria-label="Close menu">
                <Icon name="close" size={20} />
              </button>
            </div>
            <ul className="flex-1 overflow-y-auto py-2">
              <li>
                <Link href="/shop" className="flex items-center gap-3 px-4 py-3 font-semibold">
                  <Icon name="grid" size={19} className="text-brand" /> All Products
                </Link>
              </li>
              {nav.map((c) => (
                <li key={c.id}>
                  <Link href={`/collections/${c.slug}`} className="flex items-center gap-3 px-4 py-3 font-semibold">
                    <Icon name={c.icon} size={19} className="text-brand" /> {c.name}
                  </Link>
                  {c.children.length > 0 && (
                    <ul className="mb-1 ml-12 border-l border-line">
                      {c.children.map((s) => (
                        <li key={s.id}>
                          <Link href={`/collections/${s.slug}`} className="block px-3 py-2 text-sm text-ink-soft">
                            {s.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
              <li className="mt-2 border-t border-line pt-2">
                <Link href="/blog" className="flex items-center gap-3 px-4 py-3 font-semibold">
                  <Icon name="book" size={19} className="text-brand" /> Guides & Blog
                </Link>
              </li>
            </ul>
            {phone && (
              <a href={`tel:${phone.replace(/[^0-9+]/g, "")}`} className="m-4 btn-dark">
                <Icon name="phone" size={17} /> {phone}
              </a>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

let indexPromise: Promise<SearchItem[]> | null = null;
/** The search index is fetched once, the first time a shopper uses search. */
function loadSearchIndex(): Promise<SearchItem[]> {
  indexPromise ??= fetch("/api/search-index")
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<SearchItem[]>;
    })
    .catch(() => {
      indexPromise = null; // try again on the next keystroke
      return [];
    });
  return indexPromise;
}

function SearchBox() {
  const router = useRouter();
  const [items, setItems] = useState<SearchItem[]>([]);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const wrap = useRef<HTMLDivElement>(null);
  const results = useMemo(() => searchItems(items, q).slice(0, 6), [items, q]);
  const ensureIndex = () => {
    if (!items.length) loadSearchIndex().then(setItems);
  };

  useEffect(() => {
    const close = (e: MouseEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  function go(path: string) {
    setOpen(false);
    setQ("");
    router.push(path);
  }

  return (
    <div ref={wrap} className="relative w-full max-w-2xl">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && results[active]) go(`/products/${results[active].handle}`);
          else if (q.trim()) go(`/shop?q=${encodeURIComponent(q.trim())}`);
        }}
        className="flex h-11 items-center rounded-full border-2 border-ink/80 bg-white pl-4 focus-within:border-brand"
      >
        <Icon name="search" size={18} className="text-muted" />
        <input
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            ensureIndex();
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            ensureIndex();
            setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(results.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(-1, a - 1));
            } else if (e.key === "Escape") setOpen(false);
          }}
          placeholder="Search by product, model (e.g. GN-8324) or category"
          className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-muted"
          aria-label="Search products"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && q.length > 0}
          aria-controls="search-results"
          autoComplete="off"
        />
        <button type="submit" className="m-1 h-8 rounded-full bg-brand px-4 text-xs font-bold uppercase tracking-wide text-white hover:bg-brand-dark">
          Search
        </button>
      </form>

      {open && q.trim() && (
        <div id="search-results" className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-white shadow-2xl">
          {results.length === 0 ? (
            <p className="px-4 py-5 text-sm text-muted">No products match “{q}”.</p>
          ) : (
            <ul role="listbox">
              {results.map((r, i) => (
                <li key={r.handle} role="option" aria-selected={i === active}>
                  <button
                    type="button"
                    onMouseEnter={() => setActive(i)}
                    onClick={() => go(`/products/${r.handle}`)}
                    className={cn("flex w-full items-center gap-3 px-4 py-2.5 text-left", i === active && "bg-surface")}
                  >
                    <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded border border-line bg-white">
                      {r.image ? (
                        <SmartImage src={r.image} alt="" sizes="48px" width={96} height={96} className="h-full w-full object-contain" />
                      ) : (
                        <Icon name="box" size={18} className="text-muted" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{r.title}</span>
                      <span className="text-xs text-muted">
                        {r.model ? `${r.model} · ` : ""}
                        {r.categoryNames[0]}
                      </span>
                    </span>
                    <span className="text-sm font-bold text-brand">{formatPrice(r.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            onClick={() => go(`/shop?q=${encodeURIComponent(q.trim())}`)}
            className="flex w-full items-center justify-center gap-1 border-t border-line bg-surface/60 py-2.5 text-sm font-semibold hover:text-brand"
          >
            See all results <Icon name="arrow" size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
