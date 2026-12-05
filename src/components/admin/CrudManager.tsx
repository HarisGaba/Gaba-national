"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { api, Drawer, move, PageHeader, ReorderButtons, useAdminUi } from "./ui";

interface Base {
  id: string;
  order: number;
}

export interface CrudConfig<T extends Base> {
  collection: "hero" | "categories" | "posts" | "faqs" | "sections" | "testimonials" | "pages";
  title: string;
  description: string;
  singular: string;
  /** Fresh item for "Add new" */
  blank: () => Omit<T, "id">;
  summary: (item: T) => { title: string; subtitle?: string; image?: string; icon?: string; meta?: React.ReactNode };
  /** Optional on/off switch shown on each row (published/draft, visible/hidden…) */
  toggle?: { isOn: (item: T) => boolean; patch: (on: boolean) => Partial<T>; onLabel: string; offLabel: string };
  Form: (props: { draft: T; set: (patch: Partial<T>) => void }) => React.ReactNode;
  /** Extra content under the header (tips, preview links…) */
  intro?: React.ReactNode;
}

export function CrudManager<T extends Base>({ initial, config, onChanged, hideHeader }: { initial: T[]; config: CrudConfig<T>; /** Called after every saved change (create, edit, delete, reorder, toggle) */ onChanged?: (items: T[]) => void; /** Render only the add button (the page supplies its own header) */ hideHeader?: boolean }) {
  const { toast, confirm } = useAdminUi();
  const [items, setItems] = useState<T[]>(() => [...initial].sort((a, b) => a.order - b.order));
  const [draft, setDraft] = useState<T | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const url = `/api/admin/${config.collection}`;
  const onChangedRef = useRef(onChanged);
  onChangedRef.current = onChanged;
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    onChangedRef.current?.(items);
  }, [items]);

  function openNew() {
    setDraft({ ...(config.blank() as T), id: "" });
    setIsNew(true);
  }

  async function save() {
    if (!draft) return;
    setSaving(true);
    try {
      if (isNew) {
        const { id: _omit, ...body } = draft;
        void _omit;
        const created = await api<T>("POST", url, body);
        setItems((list) => [...list, created]);
        toast("success", `${config.singular} created`);
      } else {
        const updated = await api<T>("PUT", `${url}/${encodeURIComponent(draft.id)}`, draft);
        setItems((list) => list.map((i) => (i.id === updated.id ? updated : i)));
        toast("success", "Changes saved");
      }
      setDraft(null);
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(item: T) {
    const name = config.summary(item).title || config.singular;
    const ok = await confirm({ title: `Delete ${config.singular.toLowerCase()}?`, message: `"${name}" will be removed from the site. This can't be undone.` });
    if (!ok) return;
    try {
      await api("DELETE", `${url}/${encodeURIComponent(item.id)}`);
      setItems((list) => list.filter((i) => i.id !== item.id));
      toast("success", `${config.singular} deleted`);
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function reorder(from: number, to: number) {
    const next = move(items, from, to);
    if (next === items || from === to) return;
    const previous = items;
    setItems(next);
    try {
      await api("PATCH", url, { ids: next.map((i) => i.id) });
      toast("success", "Order saved");
    } catch (e) {
      setItems(previous);
      toast("error", (e as Error).message);
    }
  }

  async function toggle(item: T) {
    if (!config.toggle) return;
    const on = !config.toggle.isOn(item);
    try {
      const updated = await api<T>("PUT", `${url}/${encodeURIComponent(item.id)}`, { ...item, ...config.toggle.patch(on) });
      setItems((list) => list.map((i) => (i.id === updated.id ? updated : i)));
      toast("success", on ? `${config.singular} is now ${config.toggle.onLabel.toLowerCase()}` : `${config.singular} is now ${config.toggle.offLabel.toLowerCase()}`);
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  return (
    <div>
      {hideHeader ? (
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm text-muted">{config.description}</p>
          <button onClick={openNew} className="btn-brand shrink-0">
            <Icon name="plus" size={16} /> Add {config.singular.toLowerCase()}
          </button>
        </div>
      ) : (
        <PageHeader
          title={config.title}
          description={config.description}
          actions={
            <button onClick={openNew} className="btn-brand">
              <Icon name="plus" size={16} /> Add {config.singular.toLowerCase()}
            </button>
          }
        />
      )}
      {config.intro}

      {items.length === 0 ? (
        <div className="card py-14 text-center">
          <p className="font-semibold">Nothing here yet</p>
          <button onClick={openNew} className="btn-brand mt-4">
            <Icon name="plus" size={16} /> Add the first {config.singular.toLowerCase()}
          </button>
        </div>
      ) : (
        <ul className="card divide-y divide-line" aria-label={`${config.title}: drag rows to reorder`}>
          {items.map((item, idx) => {
            const s = config.summary(item);
            const on = config.toggle?.isOn(item);
            return (
              <li
                key={item.id}
                data-id={item.id}
                onDragOver={(e) => {
                  if (dragFrom === null) return;
                  e.preventDefault();
                  setDragOver(idx);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragFrom !== null) reorder(dragFrom, idx);
                  setDragFrom(null);
                  setDragOver(null);
                }}
                className={cn(
                  "flex items-center gap-2 px-2 py-3 transition-colors sm:gap-3 sm:px-4",
                  dragFrom === idx && "opacity-40",
                  dragOver === idx && dragFrom !== null && dragFrom !== idx && (dragFrom < idx ? "shadow-[inset_0_-3px_0_var(--color-brand)]" : "shadow-[inset_0_3px_0_var(--color-brand)]"),
                  config.toggle && !on && "bg-surface/60",
                )}
              >
                <span
                  draggable
                  onDragStart={(e) => {
                    setDragFrom(idx);
                    e.dataTransfer.effectAllowed = "move";
                    e.dataTransfer.setData("text/plain", item.id);
                  }}
                  onDragEnd={() => {
                    setDragFrom(null);
                    setDragOver(null);
                  }}
                  className="hidden cursor-grab select-none px-1 text-muted active:cursor-grabbing sm:block"
                  title="Drag to reorder"
                  aria-hidden="true"
                >
                  <svg width="12" height="18" viewBox="0 0 12 18" fill="currentColor">
                    {[3, 9, 15].map((y) => (
                      <g key={y}>
                        <circle cx="3" cy={y} r="1.6" />
                        <circle cx="9" cy={y} r="1.6" />
                      </g>
                    ))}
                  </svg>
                </span>
                <ReorderButtons index={idx} length={items.length} onMove={reorder} />
                {(s.image !== undefined || s.icon) && (
                  <span className="hidden h-12 w-16 shrink-0 place-items-center overflow-hidden rounded border border-line bg-surface sm:grid">
                    {s.image ? (
                      <img src={s.image} alt="" className="h-full w-full object-contain" />
                    ) : (
                      <Icon name={s.icon || "image"} size={20} className="text-muted" />
                    )}
                  </span>
                )}
                <button onClick={() => (setDraft(item), setIsNew(false))} className="min-w-0 flex-1 text-left">
                  <span className={cn("block truncate text-sm font-semibold hover:text-brand", config.toggle && !on && "text-muted")}>{s.title || <em className="text-muted">Untitled</em>}</span>
                  {s.subtitle && <span className="block truncate text-xs text-muted">{s.subtitle}</span>}
                </button>
                {s.meta}
                {config.toggle && (
                  <button
                    onClick={() => toggle(item)}
                    role="switch"
                    aria-checked={on}
                    title="Click to toggle"
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      on ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700",
                    )}
                  >
                    <span className={cn("h-1.5 w-1.5 rounded-full", on ? "bg-emerald-500" : "bg-amber-500")} />
                    {on ? config.toggle.onLabel : config.toggle.offLabel}
                  </button>
                )}
                <button onClick={() => (setDraft(item), setIsNew(false))} className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-ink-soft hover:bg-surface hover:text-ink" aria-label="Edit">
                  <Icon name="edit" size={17} />
                </button>
                <button onClick={() => remove(item)} className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-ink-soft hover:bg-red-50 hover:text-red-600" aria-label="Delete">
                  <Icon name="trash" size={17} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Drawer
        open={Boolean(draft)}
        title={isNew ? `New ${config.singular.toLowerCase()}` : `Edit ${config.singular.toLowerCase()}`}
        onClose={() => setDraft(null)}
        footer={
          <>
            <button onClick={() => setDraft(null)} className="btn-outline">
              Cancel
            </button>
            <button onClick={save} disabled={saving} className="btn-brand min-w-28">
              {saving ? "Saving…" : isNew ? "Create" : "Save changes"}
            </button>
          </>
        }
      >
        {draft && <config.Form draft={draft} set={(patch) => setDraft((d) => (d ? { ...d, ...patch } : d))} />}
      </Drawer>
    </div>
  );
}
