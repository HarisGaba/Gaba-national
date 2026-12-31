"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import type { SearchHit } from "@/app/api/admin/search/route";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { api } from "./ui";

export interface SearchPage {
  label: string;
  href: string;
  icon: string;
}

/** Top-bar search: jump to any admin page, product or order. Opens with Ctrl/⌘ + K. */
export function AdminSearch({ pages }: { pages: SearchPage[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (open) input.current?.focus();
    else {
      setQ("");
      setHits([]);
    }
    setActive(0);
  }, [open]);

  useEffect(() => {
    if (q.trim().length < 2) return setHits([]);
    let current = true;
    const t = setTimeout(() => {
      api<SearchHit[]>("GET", `/api/admin/search?q=${encodeURIComponent(q)}`)
        .then((r) => current && setHits(r))
        .catch(() => current && setHits([]));
    }, 180);
    return () => {
      current = false;
      clearTimeout(t);
    };
  }, [q]);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const p = pages.filter((x) => x.label.toLowerCase().includes(term)).map((x) => ({ ...x, detail: "Page" }));
    return [...p, ...hits.map((h) => ({ label: h.label, detail: h.detail, href: h.href, icon: h.kind === "order" ? "cart" : "box" }))];
  }, [q, pages, hits]);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="Search the admin" className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-white/70 transition hover:text-white sm:w-full sm:max-w-xl sm:border sm:border-white/15 sm:bg-white/10 sm:hover:bg-white/15">
        <Icon name="search" size={17} />
        <span className="hidden flex-1 text-left sm:block">Search</span>
        <kbd className="hidden rounded bg-white/10 px-1.5 py-0.5 font-sans text-[11px] sm:block">Ctrl K</kbd>
      </button>
      {open && (
        <div className="fixed inset-0 z-[85] p-3 pt-16 sm:pt-20" role="dialog" aria-modal="true" aria-label="Search the admin">
          <div className="absolute inset-0 animate-fade-in bg-black/40" onClick={() => setOpen(false)} />
          <div className="relative mx-auto flex max-h-[70vh] max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center gap-3 border-b border-line px-4">
              <Icon name="search" size={18} className="text-muted" />
              <input
                ref={input}
                value={q}
                onChange={(e) => (setQ(e.target.value), setActive(0))}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setOpen(false);
                  if (e.key === "Enter" && rows[active]) go(rows[active].href);
                  const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
                  if (!step) return;
                  e.preventDefault();
                  setActive((a) => Math.max(0, Math.min(rows.length - 1, a + step)));
                }}
                placeholder="Pages, products, orders, customers…"
                aria-label="Search"
                className="h-13 min-w-0 flex-1 text-base outline-none"
              />
              <button onClick={() => setOpen(false)} aria-label="Close search" className="rounded border border-line px-1.5 py-0.5 text-[11px] text-muted">
                Esc
              </button>
            </div>
            <ul className="overflow-y-auto p-2">
              {rows.map((r, i) => (
                <li key={r.href}>
                  <button onClick={() => go(r.href)} onMouseMove={() => setActive(i)} className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm", i === active && "bg-surface")}>
                    <Icon name={r.icon} size={17} className={i === active ? "text-brand" : "text-muted"} />
                    <span className="min-w-0 flex-1 truncate font-medium">{r.label}</span>
                    <span className="max-w-[45%] shrink-0 truncate text-xs text-muted">{r.detail}</span>
                  </button>
                </li>
              ))}
              {rows.length === 0 && <li className="px-3 py-8 text-center text-sm text-muted">Nothing found for “{q}”</li>}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
