import "server-only";
import { store, StoreError } from "@/lib/store";
import * as leopards from "@/lib/leopards";
import { ORDER_STATUS_LABEL } from "@/lib/order-labels";
import { SHIPMENT_STATUSES, type ItemStatus, type Order, type OrderStatus, type Shipment, type ShipmentStatus } from "@/types/catalog";

export const SHIPMENT_STATUS_LABEL: Record<ShipmentStatus, string> = {
  not_booked: "Not booked",
  booked: "Booked",
  in_transit: "In transit",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  returned: "Returned",
  cancelled: "Cancelled",
};

/** How a courier status moves the order and its items forward (never backwards). */
const ORDER_FOR: Partial<Record<ShipmentStatus, { order: OrderStatus; item: ItemStatus }>> = {
  booked: { order: "packed", item: "packed" },
  in_transit: { order: "dispatched", item: "dispatched" },
  out_for_delivery: { order: "dispatched", item: "dispatched" },
  delivered: { order: "delivered", item: "delivered" },
};
const ORDER_RANK: Record<OrderStatus, number> = { pending: 0, confirmed: 1, processing: 2, packed: 3, dispatched: 4, delivered: 5, cancelled: 9, refunded: 9 };
const ITEM_RANK: Record<ItemStatus, number> = { pending: 0, processing: 1, packed: 2, dispatched: 3, delivered: 4, cancelled: 9, returned: 9 };

/** Apply a shipment status change to an order (inside a transaction). */
function applyShipmentStatus(o: Order, status: ShipmentStatus, detail: string, actor: string, now: string) {
  const sh = o.shipment!;
  if (sh.status !== status) {
    o.history.push({ at: now, by: actor, message: `Leopard Courier: ${SHIPMENT_STATUS_LABEL[sh.status]} → ${SHIPMENT_STATUS_LABEL[status]}${detail ? ` (${detail})` : ""}` });
    sh.status = status;
  }
  sh.events.push({ at: now, status, detail });
  sh.events = sh.events.slice(-30);
  sh.lastSyncedAt = now;
  const target = ORDER_FOR[status];
  if (target && ORDER_RANK[o.status] < ORDER_RANK[target.order]) {
    o.history.push({ at: now, by: actor, message: `Status: ${ORDER_STATUS_LABEL[o.status]} → ${ORDER_STATUS_LABEL[target.order]} (from courier)` });
    o.status = target.order;
    o.timeline[target.order] ??= now;
    for (const item of o.items) {
      if (ITEM_RANK[item.status] < ITEM_RANK[target.item]) {
        item.status = target.item;
        item.updatedAt = now;
        item.courier = sh.courier;
        item.trackingNumber ||= sh.trackingNumber;
      }
    }
  }
  if (status === "returned") o.history.push({ at: now, by: actor, message: "Parcel returned to shipper. Decide whether to refund or re-send." });
  o.updatedAt = now;
}

async function mutateOrder(id: string, fn: (o: Order, now: string) => void): Promise<Order> {
  return store.transaction("orders", (orders) => {
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) throw new StoreError("Order not found", 404);
    const o = structuredClone(orders[idx]);
    fn(o, new Date().toISOString());
    const next = [...orders];
    next[idx] = o;
    return { items: next, result: o };
  });
}

export interface BookInput {
  weightGrams?: unknown;
  pieces?: unknown;
  codAmount?: unknown;
  destinationCity?: unknown;
  destinationCityId?: unknown;
  notes?: unknown;
}

export async function bookShipment(id: string, input: BookInput, actor: string): Promise<Order> {
  const [order, settings] = await Promise.all([store.get("orders", id), store.getSettings()]);
  if (!order) throw new StoreError("Order not found", 404);
  if (order.status === "cancelled" || order.status === "refunded") throw new StoreError("This order is cancelled");
  if (order.shipment && !["not_booked", "cancelled"].includes(order.shipment.status)) throw new StoreError(`Already booked: ${order.shipment.trackingNumber}`, 409);
  const cfg = settings.courier.leopards;
  const weightGrams = Math.round(Number(input.weightGrams) || cfg.defaultWeightGrams || 1000);
  const pieces = Math.max(1, Math.round(Number(input.pieces) || 1));
  const codAmount = Math.max(0, Math.round(Number(input.codAmount ?? (order.paymentStatus === "paid" ? 0 : order.total)) || 0));
  const destinationCity = String(input.destinationCity || order.customer.city).trim().slice(0, 60);
  const notes = String(input.notes || "").trim().slice(0, 300);
  if (weightGrams < 1 || weightGrams > 100_000) throw new StoreError("Weight must be between 1 g and 100 kg");

  const result = await leopards.book(cfg, {
    orderNumber: order.number,
    weightGrams,
    pieces,
    codAmount,
    destinationCity,
    destinationCityId: String(input.destinationCityId || "").trim() || undefined,
    consignee: { name: order.customer.name, phone: order.customer.phone, email: order.customer.email, address: `${order.customer.address}, ${order.customer.city}` },
    instructions: notes,
  });

  return mutateOrder(id, (o, now) => {
    const shipment: Shipment = {
      courier: "Leopard Courier",
      status: "not_booked",
      trackingNumber: result.trackingNumber,
      weightGrams,
      pieces,
      codAmount,
      destinationCity,
      notes,
      mode: result.mode,
      slipUrl: result.slipUrl,
      bookedAt: now,
      lastSyncedAt: null,
      events: [],
    };
    o.shipment = shipment;
    o.courier = "Leopard Courier";
    o.trackingNumber = result.trackingNumber;
    o.history.push({ at: now, by: actor, message: `Booked with Leopard Courier${result.mode === "mock" ? " (mock)" : ""}: CN ${result.trackingNumber}, ${weightGrams} g, ${pieces} pc, COD Rs.${codAmount}` });
    applyShipmentStatus(o, "booked", "Consignment booked", actor, now);
  });
}

export async function refreshShipment(id: string, actor: string): Promise<Order> {
  const [order, settings] = await Promise.all([store.get("orders", id), store.getSettings()]);
  if (!order?.shipment || order.shipment.status === "not_booked") throw new StoreError("Book the shipment first", 400);
  if (["delivered", "returned", "cancelled"].includes(order.shipment.status)) return order;
  const res = await leopards.track(settings.courier.leopards, order.shipment.trackingNumber, order.shipment.status, order.shipment.mode);
  return mutateOrder(id, (o, now) => applyShipmentStatus(o, res.status, res.detail, actor, now));
}

export async function setShipmentStatus(id: string, status: unknown, actor: string): Promise<Order> {
  if (!SHIPMENT_STATUSES.includes(status as ShipmentStatus) || status === "not_booked") throw new StoreError("Unknown shipment status");
  return mutateOrder(id, (o, now) => {
    if (!o.shipment) throw new StoreError("Book the shipment first", 400);
    applyShipmentStatus(o, status as ShipmentStatus, "Updated manually", actor, now);
  });
}

export async function cancelShipment(id: string, actor: string): Promise<Order> {
  const [order, settings] = await Promise.all([store.get("orders", id), store.getSettings()]);
  if (!order?.shipment) throw new StoreError("Nothing to cancel", 400);
  if (["in_transit", "out_for_delivery", "delivered"].includes(order.shipment.status)) throw new StoreError("The parcel is already on its way and can't be cancelled here", 409);
  await leopards.cancel(settings.courier.leopards, order.shipment.trackingNumber, order.shipment.mode);
  return mutateOrder(id, (o, now) => applyShipmentStatus(o, "cancelled", "Booking cancelled", actor, now));
}
