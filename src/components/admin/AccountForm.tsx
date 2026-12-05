"use client";

import { useEffect, useState } from "react";
import type { PublicAdminUser } from "@/types/catalog";
import { PERMISSION_INFO } from "@/lib/permissions";
import { api, PageHeader, Panel, TextInput, useAdminUi } from "./ui";

export function AccountForm({ user }: { user: PublicAdminUser }) {
  const { toast } = useAdminUi();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) return toast("error", "The new passwords don't match");
    setSaving(true);
    try {
      await api("PUT", "/api/admin/account", { currentPassword: current, newPassword: next });
      toast("success", "Password changed. Other devices have been signed out.");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      toast("error", (err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="My account" description={`${user.name} · @${user.username}`} />
      <Panel title="Your access">
        <p className="text-sm">
          Role: <strong>{user.role === "super_admin" ? "Super admin (full access)" : "Staff"}</strong>
        </p>
        <ul className="flex flex-wrap gap-2">
          {user.permissions.map((p) => (
            <li key={p} className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold text-ink-soft">
              {PERMISSION_INFO[p].label}
            </li>
          ))}
        </ul>
      </Panel>
      <TwoFactorPanel initial={user} />
      {user.role !== "super_admin" ? (
        <Panel title="Password">
          <p className="text-sm text-ink-soft">Your password is managed by the Admin. If you need it changed or have forgotten it, ask your admin (Admin → Users).</p>
        </Panel>
      ) : (
      <Panel title="Change password" description="At least 8 characters. Changing it signs you out on other devices. Forgot it? Use “Forgot password?” on the sign-in page.">
        <form onSubmit={save} className="max-w-sm space-y-4">
          <TextInput label="Current password" type="password" autoComplete="current-password" value={current} onChange={setCurrent} required />
          <TextInput label="New password" type="password" autoComplete="new-password" value={next} onChange={setNext} required minLength={8} />
          <TextInput label="Repeat new password" type="password" autoComplete="new-password" value={confirm} onChange={setConfirm} required />
          <button disabled={saving} className="btn-brand">
            {saving ? "Saving…" : "Change password"}
          </button>
        </form>
      </Panel>
      )}
    </div>
  );
}

function TwoFactorPanel({ initial }: { initial: PublicAdminUser }) {
  const { toast } = useAdminUi();
  const [user, setUser] = useState(initial);
  const [setup, setSetup] = useState<{ secret: string; qr: string; uri: string } | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [email, setEmail] = useState(initial.email);
  const [busy, setBusy] = useState(false);
  const [smtp, setSmtp] = useState<{ provider: string; smtpConfigured: boolean; host: string | null } | null>(null);

  useEffect(() => {
    api<{ provider: string; smtpConfigured: boolean; host: string | null }>("GET", "/api/admin/account/test-email").then(setSmtp, () => undefined);
  }, []);

  async function testEmail() {
    setBusy(true);
    try {
      const r = await api<{ to: string }>("POST", "/api/admin/account/test-email");
      toast("success", `Test email sent to ${r.to}. Check the inbox (and spam folder).`);
    } catch (err) {
      toast("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function run<T>(body: Record<string, unknown>, ok: (r: T) => void) {
    setBusy(true);
    try {
      ok(await api<T>("POST", "/api/admin/account/totp", body));
    } catch (err) {
      toast("error", (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const usingApp = user.otpMethod === "totp" && user.totpEnabled;

  return (
    <Panel title="Two-step verification (optional)" description="Sign-in normally needs only your password. Turn on an authenticator app for an extra 6-digit code at every sign-in. Your email is also where the Admin's Forgot-password code is sent.">
      <p className="text-sm">
        Current method:{" "}
        <strong>{usingApp ? "Authenticator app code at every sign-in" : "Password only"}</strong>
        {user.email ? <span className="text-muted"> · email {user.email}</span> : <span className="text-muted"> · no email set</span>}
      </p>

      {!usingApp && !setup && (
        <button type="button" disabled={busy} onClick={() => run<{ secret: string; qr: string; uri: string }>({ action: "start" }, setSetup)} className="btn-dark">
          Turn on an authenticator app
        </button>
      )}

      {setup && (
        <div className="grid gap-4 rounded-lg border border-line p-4 sm:grid-cols-[200px_1fr]">
          <div className="rounded bg-white" dangerouslySetInnerHTML={{ __html: setup.qr }} aria-label="QR code for your authenticator app" />
          <div className="space-y-3 text-sm">
            <p>1. Scan this QR code with your authenticator app, or enter this key manually:</p>
            <p className="break-all rounded bg-surface px-2 py-1.5 font-mono text-xs">{setup.secret.replace(/(.{4})/g, "$1 ").trim()}</p>
            <p>2. Enter the 6-digit code the app shows:</p>
            <div className="flex gap-2">
              <input value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))} inputMode="numeric" className="field-input w-32 text-center font-mono tracking-widest" aria-label="Code from the app" />
              <button
                type="button"
                disabled={busy || code.length !== 6}
                onClick={() =>
                  run<PublicAdminUser>({ action: "confirm", secret: setup.secret, code }, (u) => {
                    setUser(u);
                    setSetup(null);
                    setCode("");
                    toast("success", "Authenticator app is now required at sign-in");
                  })
                }
                className="btn-brand"
              >
                Confirm
              </button>
              <button type="button" onClick={() => setSetup(null)} className="btn-outline">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <TextInput label="Email" type="email" value={email} onChange={setEmail} />
        <TextInput label="Your password (to confirm)" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !password}
            onClick={() =>
              run<PublicAdminUser>({ action: "set-email", email, password }, (u) => {
                setUser(u);
                setPassword("");
                toast("success", "Email saved");
              })
            }
            className="btn-outline"
          >
            Save email
          </button>
          {usingApp && (
            <button
              type="button"
              disabled={busy || !password}
              onClick={() =>
                run<PublicAdminUser>({ action: "use-email", password }, (u) => {
                  setUser(u);
                  setPassword("");
                  toast("success", "Switched to email codes");
                })
              }
              className="btn-outline"
            >
              Turn off the authenticator app
            </button>
          )}
        </div>
      </div>

      {smtp && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-surface px-3 py-2.5 text-xs">
          <span>
            Email delivery:{" "}
            {smtp.provider === "smtp" && smtp.smtpConfigured ? (
              <strong className="text-emerald-700">SMTP via {smtp.host}</strong>
            ) : smtp.provider === "smtp" ? (
              <strong className="text-amber-700">SMTP selected but SMTP_HOST / SMTP_USER / SMTP_PASS are incomplete: codes go to the server log</strong>
            ) : (
              <strong className="text-amber-700">not set up: codes go to the server log{smtp.provider === "file" ? " and data/dev-otp-outbox.jsonl" : ""}</strong>
            )}
          </span>
          {smtp.smtpConfigured && (
            <button type="button" disabled={busy || !user.email} onClick={testEmail} className="btn-outline px-3 py-1.5 text-xs">
              Send test email
            </button>
          )}
        </div>
      )}
    </Panel>
  );
}
