"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

export function Newsletter({ title, text }: { title: string; text: string }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<{ status: "idle" | "loading" | "done" | "error"; message?: string }>({ status: "idle" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ status: "loading" });
    const res = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) {
      setState({ status: "done", message: "You're subscribed. Thank you!" });
      setEmail("");
    } else setState({ status: "error", message: data.error || "Couldn't subscribe right now. Please try again." });
  }

  return (
    <section className="mt-14 bg-ink text-white">
      <div className="container-page flex flex-col items-start gap-6 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-4">
          <span className="hidden h-14 w-14 shrink-0 place-items-center rounded-full bg-brand sm:grid">
            <Icon name="mail" size={24} />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold uppercase tracking-wide">{title}</h2>
            <p className="mt-1 text-sm text-white/70">{text}</p>
          </div>
        </div>
        <form onSubmit={submit} className="w-full max-w-md">
          <div className="flex h-12 overflow-hidden rounded-md bg-white">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              className="min-w-0 flex-1 px-4 text-sm text-ink outline-none"
              aria-label="Email address"
            />
            <button disabled={state.status === "loading"} className="bg-brand px-5 text-sm font-bold uppercase tracking-wide hover:bg-brand-dark disabled:opacity-60">
              {state.status === "loading" ? "…" : "Subscribe"}
            </button>
          </div>
          {state.message && (
            <p className={`mt-2 text-sm ${state.status === "error" ? "text-red-300" : "text-green-300"}`} role="status">
              {state.message}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
