"use client";

import { useState } from "react";
import { OrderView } from "@/components/orders/OrderView";
import type { PublicOrder } from "@/lib/orders";

export function TrackForm({ initialNumber }: { initialNumber: string }) {
  const [number, setNumber] = useState(initialNumber);
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setOrder(null);
    const res = await fetch("/api/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ number, phone }) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : {};
    if (res?.ok) setOrder(data);
    else setError(data.error || "Couldn't look up the order right now.");
    setBusy(false);
  }

  return (
    <div className="mt-6 space-y-6">
      <form onSubmit={submit} className="card grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <label>
          <span className="field-label">Order number</span>
          <input required value={number} onChange={(e) => setNumber(e.target.value)} placeholder="GN-2026-0001" className="field-input h-11 uppercase" />
        </label>
        <label>
          <span className="field-label">Phone number</span>
          <input required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300 1234567" className="field-input h-11" />
        </label>
        <button disabled={busy} className="btn-brand h-11">
          {busy ? "Checking…" : "Track"}
        </button>
      </form>
      {error && (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      {order && <OrderView order={order} />}
    </div>
  );
}
