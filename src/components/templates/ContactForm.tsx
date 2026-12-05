"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

/** Contact form; messages land in /admin → Messages. Honeypot + minimum fill time against bots. */
export function ContactForm({ askEmail, askPhone }: { askEmail: boolean; askPhone: boolean }) {
  const [form, setForm] = useState({ name: "", phone: "", email: "", message: "" });
  const [website, setWebsite] = useState("");
  const [state, setState] = useState<{ status: "idle" | "sending" | "sent" | "error"; message?: string }>({ status: "idle" });
  const started = useRef(Date.now());
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ status: "sending" });
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, website, startedAt: started.current }),
    }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) {
      setState({ status: "sent" });
      setForm({ name: "", phone: "", email: "", message: "" });
    } else setState({ status: "error", message: data.error || "Couldn't send your message. Please call us instead." });
  }

  if (state.status === "sent") {
    return (
      <div className="card flex items-start gap-3 p-5 text-sm">
        <Icon name="check" size={22} className="shrink-0 text-emerald-600" />
        <p>
          <strong className="block">Thank you, your message has been sent.</strong>
          Our team will get back to you soon.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card relative grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
      <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-px w-px overflow-hidden opacity-0">
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
      </div>
      <label className="sm:col-span-2">
        <span className="field-label">Your name *</span>
        <input required value={form.name} onChange={set("name")} autoComplete="name" className="field-input h-11" />
      </label>
      {askPhone && (
        <label className={askEmail ? "" : "sm:col-span-2"}>
          <span className="field-label">Phone</span>
          <input type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" placeholder="0300 1234567" className="field-input h-11" />
        </label>
      )}
      {askEmail && (
        <label className={askPhone ? "" : "sm:col-span-2"}>
          <span className="field-label">Email</span>
          <input type="email" value={form.email} onChange={set("email")} autoComplete="email" className="field-input h-11" />
        </label>
      )}
      <label className="sm:col-span-2">
        <span className="field-label">Message *</span>
        <textarea required rows={5} value={form.message} onChange={set("message")} placeholder="Model number, order number or your question…" className="field-input" />
      </label>
      {state.status === "error" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2" role="alert">
          {state.message}
        </p>
      )}
      <div className="sm:col-span-2">
        <button disabled={state.status === "sending"} className="btn-brand h-11 w-full sm:w-auto sm:px-8">
          {state.status === "sending" ? "Sending…" : "Send message"}
        </button>
        <p className="mt-2 text-xs text-muted">Please add a phone number or email so we can reply.</p>
      </div>
    </form>
  );
}
