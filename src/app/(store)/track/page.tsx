import type { Metadata } from "next";
import { TrackForm } from "./TrackForm";

export const metadata: Metadata = { title: "Track your order" };

export default async function TrackPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  return (
    <div className="container-page max-w-3xl py-10">
      <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide sm:text-3xl">Track your order</h1>
      <p className="mt-1 text-sm text-muted">Enter your order number (e.g. GN-2026-0001) and the phone number used at checkout.</p>
      <TrackForm initialNumber={order ?? ""} />
    </div>
  );
}
