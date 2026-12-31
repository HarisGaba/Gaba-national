"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { IMAGE_SIZES, readImageSize, sizeWarning, type ImageSizeKey } from "@/lib/image-sizes";

/* ------------------------------------------------------------------ */
/* API helper                                                          */
/* ------------------------------------------------------------------ */

export async function api<T = unknown>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.location.href = `/admin/login?next=${encodeURIComponent(window.location.pathname)}`;
    throw new Error("Your session expired. Please sign in again.");
  }
  if (!res.ok) throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  return data as T;
}

/* ------------------------------------------------------------------ */
/* Toasts + confirm dialog                                             */
/* ------------------------------------------------------------------ */

type Toast = { id: number; kind: "success" | "error" | "warning"; message: string };
type ConfirmState = { title: string; message: string; confirmLabel: string; resolve: (ok: boolean) => void } | null;

const AdminUiContext = createContext<{
  toast: (kind: Toast["kind"], message: string) => void;
  confirm: (opts: { title: string; message: string; confirmLabel?: string }) => Promise<boolean>;
} | null>(null);

export function AdminUiProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);
  const confirmBtn = useRef<HTMLButtonElement>(null);

  const toast = useCallback((kind: Toast["kind"], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "success" ? 3000 : 8000);
  }, []);

  const confirm = useCallback(
    (opts: { title: string; message: string; confirmLabel?: string }) =>
      new Promise<boolean>((resolve) => setConfirmState({ confirmLabel: "Delete", ...opts, resolve })),
    [],
  );

  useEffect(() => {
    if (!confirmState) return;
    confirmBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        confirmState.resolve(false);
        setConfirmState(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmState]);

  const close = (ok: boolean) => {
    confirmState?.resolve(ok);
    setConfirmState(null);
  };

  return (
    <AdminUiContext.Provider value={{ toast, confirm }}>
      {children}
      <div className="pointer-events-none fixed bottom-4 right-4 z-[100] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              "pointer-events-auto flex animate-fade-in items-start gap-2.5 rounded-lg px-4 py-3 text-sm font-medium text-white shadow-lg",
              t.kind === "success" ? "bg-emerald-600" : t.kind === "warning" ? "bg-amber-600" : "bg-red-600",
            )}
            role={t.kind === "error" ? "alert" : "status"}
          >
            <Icon name={t.kind === "success" ? "check" : "alert"} size={18} className="mt-px shrink-0" />
            {t.message}
          </div>
        ))}
      </div>
      {confirmState && (
        <div className="fixed inset-0 z-[90] grid place-items-center p-4" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="absolute inset-0 animate-fade-in bg-black/50" onClick={() => close(false)} />
          <div className="relative w-full max-w-sm animate-fade-in rounded-xl bg-white p-6 shadow-2xl">
            <div className="mb-3 grid h-11 w-11 place-items-center rounded-full bg-red-50 text-red-600">
              <Icon name="trash" size={20} />
            </div>
            <h2 id="confirm-title" className="text-lg font-bold">
              {confirmState.title}
            </h2>
            <p className="mt-1.5 text-sm text-ink-soft">{confirmState.message}</p>
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-outline" onClick={() => close(false)}>
                Cancel
              </button>
              <button ref={confirmBtn} className="btn bg-red-600 text-white hover:bg-red-700" onClick={() => close(true)}>
                {confirmState.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminUiContext.Provider>
  );
}

export function useAdminUi() {
  const ctx = useContext(AdminUiContext);
  if (!ctx) throw new Error("useAdminUi must be used inside <AdminUiProvider>");
  return ctx;
}

/* ------------------------------------------------------------------ */
/* Form fields                                                         */
/* ------------------------------------------------------------------ */

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint block">{hint}</span>}
    </label>
  );
}

export function TextInput({
  label,
  hint,
  value,
  onChange,
  className,
  ...rest
}: { label: string; hint?: string; value: string | number | null | undefined; onChange: (v: string) => void; className?: string } & Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange"
>) {
  return (
    <Field label={label} hint={hint} className={className}>
      <input {...rest} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className="field-input" />
    </Field>
  );
}

export function TextArea({
  label,
  hint,
  value,
  onChange,
  rows = 4,
  className,
  ...rest
}: { label: string; hint?: string; value: string | null | undefined; onChange: (v: string) => void; rows?: number; className?: string } & Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  "value" | "onChange"
>) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea {...rest} rows={rows} value={value ?? ""} onChange={(e) => onChange(e.target.value)} className="field-input resize-y leading-6" />
    </Field>
  );
}

export function Select<T extends string>({
  label,
  hint,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  hint?: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
  className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="field-input">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function Toggle({ label, checked, onChange, hint }: { label: string; checked: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 select-none">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn("relative mt-0.5 h-6 w-11 shrink-0 rounded-full transition", checked ? "bg-brand" : "bg-line")}
      >
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", checked ? "left-[22px]" : "left-0.5")} />
      </button>
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function Panel({ title, description, children, actions }: { title: string; description?: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      <div className="space-y-4">{children}</div>
    </section>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const live = status === "active" || status === "published";
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold", live ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
      <span className={cn("h-1.5 w-1.5 rounded-full", live ? "bg-emerald-500" : "bg-amber-500")} />
      {live ? (status === "active" ? "Active" : "Published") : "Draft"}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Image field: paste a URL or upload a file                           */
/* ------------------------------------------------------------------ */

export async function uploadImage(file: File): Promise<string> {
  const body = new FormData();
  body.append("file", file);
  const res = await fetch("/api/admin/upload", { method: "POST", body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Upload failed");
  return data.url as string;
}

export function ImageField({
  label,
  value,
  onChange,
  hint,
  aspect,
  size,
}: {
  label: string;
  value: string | undefined;
  onChange: (v: string) => void;
  hint?: string;
  aspect?: string;
  /** Recommended size for this slot (see src/lib/image-sizes.ts) */
  size?: ImageSizeKey;
}) {
  const { toast } = useAdminUi();
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const spec = size ? IMAGE_SIZES[size] : null;

  async function onFile(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const warning = spec ? sizeWarning(spec, await readImageSize(file)) : null;
      onChange(await uploadImage(file));
      if (warning) toast("warning", `Uploaded. ${warning}`);
      else toast("success", "Image uploaded");
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div>
      <span className="field-label">{label}</span>
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className={cn("grid w-full shrink-0 place-items-center overflow-hidden rounded-md border border-dashed border-line bg-surface sm:w-44", aspect ?? spec?.aspect ?? "aspect-video")}>
          {value ? (
            <img src={value} alt="" className="h-full w-full object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-1 text-muted">
              <Icon name="image" size={26} />
              {spec && <span className="text-[11px] font-semibold">{spec.w} × {spec.h}</span>}
            </span>
          )}
        </div>
        <div className="flex-1 space-y-2">
          <input value={value ?? ""} onChange={(e) => onChange(e.target.value)} placeholder="https://… or upload" className="field-input" aria-label={`${label} URL`} />
          <div className="flex gap-2">
            <button type="button" className="btn-outline py-2" onClick={() => input.current?.click()} disabled={busy}>
              <Icon name="upload" size={16} /> {busy ? "Uploading…" : "Upload image"}
            </button>
            {value && (
              <button type="button" className="btn py-2 text-muted hover:text-red-600" onClick={() => onChange("")}>
                Remove
              </button>
            )}
          </div>
          {spec && <ImageSizeNote spec={spec} />}
          {hint && <p className="field-hint">{hint}</p>}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
      </div>
    </div>
  );
}

/** "Recommended size" note under an upload button. */
export function ImageSizeNote({ spec }: { spec: (typeof IMAGE_SIZES)[ImageSizeKey] }) {
  return (
    <p className="flex items-start gap-1.5 rounded-md bg-surface px-2.5 py-1.5 text-xs text-ink-soft">
      <Icon name="image" size={14} className="mt-px shrink-0" />
      <span>
        <strong>Recommended size: {spec.w} × {spec.h} px.</strong> {spec.hint}
      </span>
    </p>
  );
}

/** Editable list of plain strings (announcement lines, phone numbers, badges…). */
export function StringList({ label, values, onChange, placeholder, hint }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string; hint?: string }) {
  return (
    <div>
      <span className="field-label">{label}</span>
      <div className="space-y-2">
        {values.map((v, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={v}
              placeholder={placeholder}
              onChange={(e) => onChange(values.map((x, j) => (j === i ? e.target.value : x)))}
              className="field-input"
              aria-label={`${label} ${i + 1}`}
            />
            <ReorderButtons index={i} length={values.length} onMove={(from, to) => onChange(move(values, from, to))} />
            <button type="button" onClick={() => onChange(values.filter((_, j) => j !== i))} className="grid h-10 w-10 shrink-0 place-items-center rounded-md text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove">
              <Icon name="trash" size={16} />
            </button>
          </div>
        ))}
        <button type="button" onClick={() => onChange([...values, ""])} className="btn-outline py-2">
          <Icon name="plus" size={16} /> Add
        </button>
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function ReorderButtons({ index, length, onMove }: { index: number; length: number; onMove: (from: number, to: number) => void }) {
  return (
    <div className="flex shrink-0 flex-col">
      <button type="button" disabled={index === 0} onClick={() => onMove(index, index - 1)} className="grid h-5 w-7 place-items-center rounded text-muted hover:bg-surface hover:text-ink disabled:opacity-30" aria-label="Move up">
        <Icon name="chevron-up" size={14} />
      </button>
      <button type="button" disabled={index === length - 1} onClick={() => onMove(index, index + 1)} className="grid h-5 w-7 place-items-center rounded text-muted hover:bg-surface hover:text-ink disabled:opacity-30" aria-label="Move down">
        <Icon name="chevron-down" size={14} />
      </button>
    </div>
  );
}

/** Right-hand slide-over used for edit forms. */
export function Drawer({ open, title, onClose, children, footer }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode; footer: React.ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80]" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade-in bg-black/40" onClick={onClose} />
      <div className="absolute right-0 top-0 flex h-full w-full max-w-xl animate-slide-in flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface" aria-label="Close">
            <Icon name="close" size={19} />
          </button>
        </header>
        <div className="flex-1 space-y-5 overflow-y-auto p-5">{children}</div>
        <footer className="flex justify-end gap-2 border-t border-line bg-surface/60 px-5 py-4">{footer}</footer>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 className="text-xl font-bold tracking-tight">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
