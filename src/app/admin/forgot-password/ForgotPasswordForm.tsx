"use client";

import Link from "next/link";
import { useState } from "react";

export function ForgotPasswordForm() {
  const [step, setStep] = useState<"email" | "code" | "done">("email");
  const [email, setEmail] = useState("");
  const [destination, setDestination] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function post(body: Record<string, unknown>) {
    const res = await fetch("/api/admin/password-reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : { error: "Couldn't reach the server" };
    return { ok: Boolean(res?.ok), data };
  }

  async function request(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError("");
    const { ok, data } = await post({ action: "request", email });
    setBusy(false);
    if (!ok) return setError(data.error || "Couldn't send a code");
    setDestination(data.destination);
    setStep("code");
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError("The new passwords don't match");
    setBusy(true);
    setError("");
    const { ok, data } = await post({ action: "reset", code, newPassword: password });
    setBusy(false);
    if (!ok) {
      setError(data.error || "Couldn't reset the password");
      if (/expired|start again/i.test(data.error || "")) setStep("email");
      return;
    }
    setStep("done");
  }

  const alert = error && (
    <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
      {error}
    </p>
  );

  if (step === "done") {
    return (
      <div className="space-y-4 text-center">
        <p className="rounded-md bg-emerald-50 px-3 py-3 text-sm text-emerald-800">Your password has been changed. Other devices were signed out.</p>
        <Link href="/admin/login" className="btn-brand h-11 w-full">
          Sign in
        </Link>
      </div>
    );
  }

  if (step === "code") {
    return (
      <form onSubmit={reset} className="space-y-4">
        <p className="rounded-md bg-surface px-3 py-2.5 text-sm text-ink-soft">We sent a 6-digit code to {destination}. It expires in 10 minutes.</p>
        <label className="block">
          <span className="field-label">Code</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            required
            autoFocus
            className="field-input text-center font-mono text-2xl tracking-[0.5em]"
            aria-label="6-digit code"
          />
        </label>
        <label className="block">
          <span className="field-label">New password</span>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={8} required className="field-input" />
        </label>
        <label className="block">
          <span className="field-label">Repeat new password</span>
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required className="field-input" />
        </label>
        {alert}
        <button disabled={busy || code.length !== 6} className="btn-brand h-11 w-full">
          {busy ? "Saving…" : "Set new password"}
        </button>
        <div className="flex justify-between text-sm">
          <button type="button" onClick={() => (setStep("email"), setError(""))} className="text-muted hover:text-ink">
            ← Back
          </button>
          <button type="button" onClick={() => request()} className="font-semibold text-brand hover:underline">
            Send a new code
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={request} className="space-y-4">
      <label className="block">
        <span className="field-label">Admin email</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required autoFocus className="field-input" placeholder="admin@example.com" />
      </label>
      {alert}
      <button disabled={busy} className="btn-brand h-11 w-full">
        {busy ? "Sending…" : "Email me a code"}
      </button>
      <p className="text-center text-sm">
        <Link href="/admin/login" className="text-muted hover:text-ink">
          ← Back to sign in
        </Link>
      </p>
    </form>
  );
}
