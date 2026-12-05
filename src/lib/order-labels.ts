import type { ItemStatus, OrderStatus, PaymentStatus } from "@/types/catalog";

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  packed: "Packed",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};
export const ITEM_STATUS_LABEL: Record<ItemStatus, string> = {
  pending: "Pending",
  processing: "Processing",
  packed: "Packed",
  dispatched: "Dispatched",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = { unpaid: "Unpaid", paid: "Paid", refunded: "Refunded" };

/** Tailwind classes for status pills. */
export const STATUS_TONE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-800",
  confirmed: "bg-sky-50 text-sky-800",
  processing: "bg-indigo-50 text-indigo-800",
  packed: "bg-violet-50 text-violet-800",
  dispatched: "bg-blue-50 text-blue-800",
  delivered: "bg-emerald-50 text-emerald-800",
  cancelled: "bg-zinc-100 text-zinc-600",
  refunded: "bg-zinc-100 text-zinc-600",
  returned: "bg-zinc-100 text-zinc-600",
  unpaid: "bg-amber-50 text-amber-800",
  paid: "bg-emerald-50 text-emerald-800",
};
