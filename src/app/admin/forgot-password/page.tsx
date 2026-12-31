import type { Metadata } from "next";
import { ForgotPasswordForm } from "./ForgotPasswordForm";

export const metadata: Metadata = { title: "Reset admin password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#18181b] p-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 text-center">
          <span className="inline-block rounded bg-brand px-2 py-1 font-display text-lg font-black text-white">GNE</span>
          <h1 className="mt-3 text-xl font-bold">Reset Admin password</h1>
          <p className="mt-1 text-sm text-muted">For the Admin account only. Staff passwords are managed by the Admin in /admin → Users.</p>
        </div>
        <ForgotPasswordForm />
      </div>
    </div>
  );
}
