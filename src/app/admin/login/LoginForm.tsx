"use client";

import Link from "next/link";
import { useState } from "react";

type Step = { kind: "password" } | { kind: "otp"; method: "totp" | "email"; destination: string };

export function LoginForm({ next }: { next: string }) {
  const [step, setStep] = useState<Step>({ kind: "password" });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function post(url: string, body: unknown) {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const data = res ? await res.json().catch(() => ({})) : { error: "Couldn't reach the server" };
    return { ok: Boolean(res?.ok), data };
  }

  const finish = (home?: string) => {
    window.location.href = next || home || "/admin";
  };

  async function submitPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { ok, data } = await post("/api/admin/login", { username, password });
    setBusy(false);
    if (!ok) return setError(data.error || "Sign-in failed");
    if (data.otp) {
      setPassword("");
      setStep({ kind: "otp", method: data.otp, destination: data.destination });
      return;
    }
    finish(data.home);
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { ok, data } = await post("/api/admin/login/otp", { code });
    setBusy(false);
    if (ok) return finish(data.home);
    setError(data.error || "Verification failed");
    if (/expired|sign in again|password again/i.test(data.error || "")) setStep({ kind: "password" });
  }

  async function resend() {
    setError("");
    setInfo("");
    const { ok, data } = await post("/api/admin/login/otp", { resend: true });
    if (ok) setInfo(`A new code was sent to ${data.destination}.`);
    else setError(data.error || "Couldn't send a new code");
  }

  if (step.kind === "otp") {
    return (
      <form onSubmit={submitCode} className="space-y-4">
        <div className="rounded-md bg-surface px-3 py-2.5 text-sm text-ink-soft">
          {step.method === "totp" ? "Enter the 6-digit code from your authenticator app." : `We sent a 6-digit code to ${step.destination}. It expires in 10 minutes.`}
        </div>
        <label className="block">
          <span className="field-label">Verification code</span>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            required
            autoFocus
            className="field-input text-center font-mono text-2xl tracking-[0.5em]"
            aria-label="6-digit verification code"
          />
        </label>
        {error && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
        {info && <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{info}</p>}
        <button disabled={busy || code.length !== 6} className="btn-brand h-11 w-full">
          {busy ? "Checking…" : "Verify & sign in"}
        </button>
        <div className="flex justify-between text-sm">
          <button type="button" onClick={() => (setStep({ kind: "password" }), setCode(""), setError(""))} className="text-muted hover:text-ink">
            ← Back
          </button>
          {step.method === "email" && (
            <button type="button" onClick={resend} className="font-semibold text-brand hover:underline">
              Send a new code
            </button>
          )}
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={submitPassword} className="space-y-4">
      <label className="block">
        <span className="field-label">Email or username</span>
        <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" inputMode="email" required autoFocus className="field-input" placeholder="you@example.com" />
      </label>
      <label className="block">
        <span className="field-label">Password</span>
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required className="field-input" />
      </label>
      {error && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      )}
      <button disabled={busy} className="btn-brand h-11 w-full">
        {busy ? "Signing in…" : "Continue"}
      </button>
      <p className="text-center text-sm">
        <Link href="/admin/forgot-password" className="font-semibold text-brand hover:underline">
          Forgot password?
        </Link>
        <span className="mt-1 block text-xs text-muted">Admin only. Staff: ask your admin to reset your password.</span>
      </p>
    </form>
  );
}
