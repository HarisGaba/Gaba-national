"use client";

import { useState } from "react";
import { SHIPMENT_STATUSES, type Order, type ShipmentStatus } from "@/types/catalog";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { api, Panel, useAdminUi } from "./ui";

export const SHIPMENT_LABEL: Record<ShipmentStatus, string> = {
  not_booked: "Not booked",
  booked: "Booked",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  returned: "Returned",
  cancelled: "Cancelled",
};
export const SHIPMENT_TONE: Record<ShipmentStatus, string> = {
  not_booked: "bg-zinc-100 text-zinc-600",
  booked: "bg-sky-50 text-sky-800",
  in_transit: "bg-blue-50 text-blue-800",
  out_for_delivery: "bg-indigo-50 text-indigo-800",
  delivered: "bg-emerald-50 text-emerald-800",
  returned: "bg-amber-50 text-amber-800",
  cancelled: "bg-zinc-100 text-zinc-600",
};

export interface CourierInfo {
  mode: "mock" | "live";
  trackingUrlTemplate: string;
  defaultWeightGrams: number;
}

export function ShipmentPanel({ order, courier, onUpdated }: { order: Order; courier: CourierInfo; onUpdated: (o: Order) => void }) {
  const { toast, confirm } = useAdminUi();
  const sh = order.shipment;
  const booked = sh && !["not_booked", "cancelled"].includes(sh.status);
  const [weight, setWeight] = useState(String(courier.defaultWeightGrams));
  const [pieces, setPieces] = useState("1");
  const [cod, setCod] = useState(String(order.paymentStatus === "paid" ? 0 : order.total));
  const [city, setCity] = useState(order.customer.city);
  const [cityId, setCityId] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const trackUrl = sh ? courier.trackingUrlTemplate.replace("{cn}", encodeURIComponent(sh.trackingNumber)) : "";

  async function act(action: string, body: Record<string, unknown> = {}, success = "Shipment updated") {
    setBusy(action);
    try {
      onUpdated(await api<Order>("POST", `/api/admin/orders/${order.id}/shipment`, { action, ...body }));
      toast("success", success);
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast("success", "Copied");
    } catch {
      toast("error", "Couldn't copy. Select the number and copy it manually.");
    }
  }

  const disabled = order.status === "cancelled" || order.status === "refunded";

  return (
    <Panel
      title="Leopard Courier"
      description={courier.mode === "mock" ? "Mock mode: bookings are simulated. Add your Leopards API keys in Site & Checkout to book real parcels." : "Live: bookings create real Leopards consignments."}
      actions={
        sh ? <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold", SHIPMENT_TONE[sh.status])}>{SHIPMENT_LABEL[sh.status]}</span> : undefined
      }
    >
      {booked && sh ? (
        <div className="space-y-4">
          <div className="rounded-lg bg-surface p-3">
            <p className="text-xs text-muted">Consignment number (CN){sh.mode === "mock" && " · mock"}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="font-mono text-lg font-bold">{sh.trackingNumber}</span>
              <button type="button" onClick={() => copy(sh.trackingNumber)} className="btn-outline px-2.5 py-1 text-xs">
                Copy
              </button>
              <a href={trackUrl} target="_blank" rel="noopener noreferrer" className="btn-outline px-2.5 py-1 text-xs">
                <Icon name="external" size={13} /> Track
              </a>
              <button type="button" onClick={() => copy(trackUrl)} className="btn px-2 py-1 text-xs text-muted hover:text-ink">
                Copy link
              </button>
              {sh.slipUrl && (
                <a href={sh.slipUrl} target="_blank" rel="noopener noreferrer" className="btn-outline px-2.5 py-1 text-xs">
                  Print slip
                </a>
              )}
            </div>
            <p className="mt-2 text-xs text-muted">
              {sh.weightGrams} g · {sh.pieces} pc · COD Rs.{sh.codAmount.toLocaleString("en-PK")} · to {sh.destinationCity}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy !== null} onClick={() => act("refresh", {}, "Tracking refreshed")} className="btn-brand">
              {busy === "refresh" ? "Checking…" : "Refresh tracking"}
            </button>
            <select
              value=""
              onChange={(e) => e.target.value && act("status", { status: e.target.value }, "Status set")}
              disabled={busy !== null}
              className="field-input w-auto"
              aria-label="Set shipment status manually"
            >
              <option value="">Set status manually…</option>
              {SHIPMENT_STATUSES.filter((s) => s !== "not_booked").map((s) => (
                <option key={s} value={s}>
                  {SHIPMENT_LABEL[s]}
                </option>
              ))}
            </select>
            {sh.status === "booked" && (
              <button
                type="button"
                disabled={busy !== null}
                onClick={async () => {
                  if (await confirm({ title: "Cancel this booking?", message: `CN ${sh.trackingNumber} will be cancelled with Leopards.`, confirmLabel: "Cancel booking" })) act("cancel", {}, "Booking cancelled");
                }}
                className="btn-outline text-red-600"
              >
                Cancel booking
              </button>
            )}
          </div>

          {sh.events.length > 0 && (
            <ol className="space-y-2 border-t border-line pt-3">
              {[...sh.events].reverse().map((e, i) => (
                <li key={i} className="flex gap-2 text-xs">
                  <span className={cn("mt-1 h-2 w-2 shrink-0 rounded-full", i === 0 ? "bg-brand" : "bg-line")} />
                  <span>
                    <span className="font-semibold">{SHIPMENT_LABEL[e.status]}</span>
                    {e.detail && <span className="text-muted"> · {e.detail}</span>}
                    <span className="block text-muted">{new Date(e.at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</span>
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act("book", { weightGrams: Number(weight), pieces: Number(pieces), codAmount: Number(cod), destinationCity: city, destinationCityId: cityId, notes }, "Booked with Leopard Courier");
          }}
          className="space-y-3"
        >
          {sh?.status === "cancelled" && <p className="text-xs text-muted">Previous booking {sh.trackingNumber} was cancelled. You can book again.</p>}
          <div className="grid grid-cols-2 gap-2">
            <label>
              <span className="field-label">Weight (g)</span>
              <input type="number" min={1} value={weight} onChange={(e) => setWeight(e.target.value)} className="field-input" required />
            </label>
            <label>
              <span className="field-label">Pieces</span>
              <input type="number" min={1} value={pieces} onChange={(e) => setPieces(e.target.value)} className="field-input" required />
            </label>
            <label>
              <span className="field-label">COD amount (Rs.)</span>
              <input type="number" min={0} value={cod} onChange={(e) => setCod(e.target.value)} className="field-input" />
            </label>
            <label>
              <span className="field-label">Destination city</span>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="field-input" required />
            </label>
          </div>
          <label className="block">
            <span className="field-label">Leopards city ID (optional)</span>
            <input value={cityId} onChange={(e) => setCityId(e.target.value)} placeholder="Only if the city name isn't recognised" className="field-input" />
          </label>
          <label className="block">
            <span className="field-label">Dispatch notes</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Fragile, call before delivery" className="field-input" />
          </label>
          <button disabled={disabled || busy !== null} className="btn-brand w-full">
            <Icon name="truck" size={16} /> {busy === "book" ? "Booking…" : courier.mode === "mock" ? "Book (mock)" : "Book with Leopards"}
          </button>
        </form>
      )}
    </Panel>
  );
}
