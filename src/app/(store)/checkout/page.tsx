import type { Metadata } from "next";
import { getSettings } from "@/lib/content";
import { PAYMENT_METHODS } from "@/types/catalog";
import { CheckoutForm } from "./CheckoutForm";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const settings = await getSettings();
  const methods = PAYMENT_METHODS.filter((m) => settings.checkout.payments[m].enabled).map((m) => ({
    id: m,
    label: settings.checkout.payments[m].label,
    instructions: settings.checkout.payments[m].instructions,
  }));
  return (
    <div className="container-page py-8">
      <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide sm:text-3xl">Checkout</h1>
      <p className="mt-1 text-sm text-muted">Delivery across Pakistan. No account needed.</p>
      <CheckoutForm methods={methods} hasCoupons={settings.checkout.coupons.some((c) => c.active)} />
    </div>
  );
}
