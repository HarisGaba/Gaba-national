"use client";

import { useState } from "react";
import type { ContactMessage } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { api, PageHeader, useAdminUi } from "./ui";

/** Inbox for the /contact form. */
export function MessagesAdmin({ initial }: { initial: ContactMessage[] }) {
  const { toast, confirm } = useAdminUi();
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);
  const unread = items.filter((m) => m.status === "new").length;

  async function setStatus(m: ContactMessage, status: ContactMessage["status"]) {
    try {
      const updated = await api<ContactMessage>("PUT", `/api/admin/messages/${encodeURIComponent(m.id)}`, { status });
      setItems((list) => list.map((x) => (x.id === m.id ? updated : x)));
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function remove(m: ContactMessage) {
    if (!(await confirm({ title: "Delete message?", message: `The message from ${m.name} will be deleted.` }))) return;
    try {
      await api("DELETE", `/api/admin/messages/${encodeURIComponent(m.id)}`);
      setItems((list) => list.filter((x) => x.id !== m.id));
      toast("success", "Message deleted");
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  function toggle(m: ContactMessage) {
    setOpen((o) => (o === m.id ? null : m.id));
    if (m.status === "new") void setStatus(m, "read");
  }

  return (
    <div>
      <PageHeader title="Messages" description={`Sent through the Contact Us form. ${unread} unread.`} />
      {items.length === 0 ? (
        <div className="card py-14 text-center text-sm text-muted">No messages yet. They arrive here when customers use the form on /contact.</div>
      ) : (
        <ul className="card divide-y divide-line">
          {items.map((m) => (
            <li key={m.id} data-id={m.id} className={cn("px-4 py-3", m.status === "new" && "bg-sky-50/50")}>
              <div className="flex items-center gap-3">
                <button onClick={() => toggle(m)} className="min-w-0 flex-1 text-left" aria-expanded={open === m.id}>
                  <span className="flex items-center gap-2">
                    {m.status === "new" && <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="Unread" />}
                    <span className={cn("truncate text-sm", m.status === "new" ? "font-bold" : "font-semibold")}>{m.name}</span>
                    <span className="shrink-0 text-xs text-muted">{new Date(m.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</span>
                  </span>
                  <span className="block truncate text-xs text-muted">{m.message}</span>
                </button>
                <button onClick={() => setStatus(m, m.status === "new" ? "read" : "new")} className="hidden shrink-0 rounded-full border border-line px-2.5 py-1 text-xs font-semibold text-ink-soft hover:text-ink sm:block">
                  Mark {m.status === "new" ? "read" : "unread"}
                </button>
                <button onClick={() => remove(m)} className="grid h-9 w-9 shrink-0 place-items-center rounded-md text-ink-soft hover:bg-red-50 hover:text-red-600" aria-label="Delete">
                  <Icon name="trash" size={17} />
                </button>
              </div>
              {open === m.id && (
                <div className="mt-3 rounded-lg border border-line bg-white p-4 text-sm">
                  <p className="whitespace-pre-wrap">{m.message}</p>
                  <div className="mt-3 flex flex-wrap gap-3 text-xs">
                    {m.phone && (
                      <a href={`tel:${m.phone}`} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                        <Icon name="phone" size={13} /> {m.phone}
                      </a>
                    )}
                    {m.phone && (
                      <a href={`https://wa.me/${m.phone.replace(/[^0-9]/g, "").replace(/^0/, "92")}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline">
                        <Icon name="whatsapp" size={13} /> WhatsApp
                      </a>
                    )}
                    {m.email && (
                      <a href={`mailto:${m.email}`} className="inline-flex items-center gap-1 font-semibold text-brand hover:underline">
                        <Icon name="mail" size={13} /> {m.email}
                      </a>
                    )}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
