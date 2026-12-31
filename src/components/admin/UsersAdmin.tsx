"use client";

import { useState } from "react";
import { PERMISSIONS, type Permission, type PublicAdminUser } from "@/types/catalog";
import { can, PERMISSION_INFO, ROLE_PRESETS } from "@/lib/permissions";
import { Icon } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { api, Drawer, PageHeader, Select, TextInput, Toggle, useAdminUi } from "./ui";

type Draft = { id: string; username: string; name: string; email: string; role: "super_admin" | "staff"; permissions: Permission[]; active: boolean; password: string; currentPassword?: string };

/** Strong, easy-to-read password, e.g. "Gne-7kq4-m9xt-2pwz". */
function generatePassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const block = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => alphabet[b % alphabet.length]).join("");
  return `Gne-${block()}-${block()}-${block()}`;
}

const blank = (): Draft => ({ id: "", username: "", name: "", email: "", role: "staff", permissions: ["dashboard", "orders"], active: true, password: "" });

export function UsersAdmin({ initial, me }: { initial: PublicAdminUser[]; me: PublicAdminUser }) {
  const { toast, confirm } = useAdminUi();
  const [users, setUsers] = useState(initial);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  // Revealed staff passwords (fetched on demand, kept only in this page's memory).
  const [shown, setShown] = useState<Record<string, string | null>>({});
  const [showDraftPw, setShowDraftPw] = useState(true);
  const meSuper = me.role === "super_admin";
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));

  async function reveal(u: PublicAdminUser): Promise<string | null> {
    try {
      const r = await api<{ password: string | null; reason?: string }>("GET", `/api/admin/users/${u.id}/password`);
      if (!r.password) toast("error", r.reason || "Password not available");
      setShown((m) => ({ ...m, [u.id]: r.password }));
      return r.password;
    } catch (e) {
      toast("error", (e as Error).message);
      return null;
    }
  }

  async function copyPassword(u: PublicAdminUser) {
    const pw = shown[u.id] ?? (await reveal(u));
    if (!pw) return;
    try {
      await navigator.clipboard.writeText(pw);
      toast("success", `Password for ${u.username} copied`);
    } catch {
      toast("error", "Couldn't copy. Show the password and copy it manually.");
    }
  }

  async function openEdit(u: PublicAdminUser) {
    setShowDraftPw(true);
    setDraft({ id: u.id, username: u.username, name: u.name, email: u.email, role: u.role, permissions: u.permissions, active: u.active, password: "" });
    // Prefill the staff password so the Admin sees the current one in the form.
    if (meSuper && u.role === "staff" && u.passwordViewable) {
      const pw = shown[u.id] ?? (await reveal(u));
      if (pw) setDraft((d) => (d && d.id === u.id ? { ...d, password: pw, currentPassword: pw } : d));
    }
  }

  /** Permissions this admin is allowed to hand out. */
  const grantable = (p: Permission) => meSuper || (p !== "users" && can(me, p));

  async function save() {
    if (!draft) return;
    setSaving(true);
    try {
      const { currentPassword, ...rest } = draft;
      const body = { ...rest, password: draft.password && draft.password !== currentPassword ? draft.password : undefined };
      const saved = draft.id ? await api<PublicAdminUser>("PUT", `/api/admin/users/${draft.id}`, body) : await api<PublicAdminUser>("POST", "/api/admin/users", body);
      setUsers((list) => (draft.id ? list.map((u) => (u.id === saved.id ? saved : u)) : [...list, saved]));
      if (body.password && saved.role === "staff") setShown((m) => ({ ...m, [saved.id]: body.password ?? null }));
      toast("success", draft.id ? (body.password ? "User saved and password changed" : "User saved") : `User ${saved.username} created`);
      setDraft(null);
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  async function patchUser(u: PublicAdminUser, body: Record<string, unknown>, message: string) {
    try {
      const saved = await api<PublicAdminUser>("PUT", `/api/admin/users/${u.id}`, body);
      setUsers((list) => list.map((x) => (x.id === saved.id ? saved : x)));
      toast("success", message);
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function toggleActive(u: PublicAdminUser) {
    try {
      const saved = await api<PublicAdminUser>("PUT", `/api/admin/users/${u.id}`, { active: !u.active });
      setUsers((list) => list.map((x) => (x.id === saved.id ? saved : x)));
      toast("success", saved.active ? `${u.username} activated` : `${u.username} deactivated and signed out`);
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  async function remove(u: PublicAdminUser) {
    if (!(await confirm({ title: "Delete admin user?", message: `${u.name} (@${u.username}) will lose access immediately.` }))) return;
    try {
      await api("DELETE", `/api/admin/users/${u.id}`);
      setUsers((list) => list.filter((x) => x.id !== u.id));
      toast("success", "User deleted");
    } catch (e) {
      toast("error", (e as Error).message);
    }
  }

  const canManage = (u: PublicAdminUser) => meSuper || u.role !== "super_admin";

  return (
    <div>
      <PageHeader
        title="Users & roles"
        description="Add as many admins as you need. Each one sees only the screens they have permission for; the server blocks everything else."
        actions={
          <button onClick={() => setDraft(blank())} className="btn-brand">
            <Icon name="plus" size={16} /> Add user
          </button>
        }
      />

      <ul className="card divide-y divide-line">
        {users.map((u) => (
          <li key={u.id} className={cn("flex flex-wrap items-center gap-3 px-4 py-3", !u.active && "bg-surface/70")}>
            <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full font-bold uppercase", u.role === "super_admin" ? "bg-brand text-white" : "bg-surface text-ink-soft")}>
              {(u.name || u.username).slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">
                {u.name} <span className="font-normal text-muted">@{u.username}</span>
                {u.id === me.id && <span className="ml-2 rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold uppercase text-ink-soft">You</span>}
              </p>
              <p className="mt-1 flex flex-wrap gap-1">
                {u.role === "super_admin" ? (
                  <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">Super admin · all permissions</span>
                ) : (
                  u.permissions.map((p) => (
                    <span key={p} className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                      {PERMISSION_INFO[p].label}
                    </span>
                  ))
                )}
              </p>
            </div>
            {meSuper && u.role === "staff" && (
              <span className="flex items-center gap-1.5 rounded-md border border-line bg-white px-2 py-1 text-xs">
                <span className="text-muted">Password:</span>
                {u.passwordViewable ? (
                  <>
                    <code className="font-mono text-ink">{shown[u.id] ? shown[u.id] : "••••••••"}</code>
                    <button onClick={() => (shown[u.id] ? setShown((m) => ({ ...m, [u.id]: null })) : reveal(u))} className="font-semibold text-brand hover:underline" aria-label={shown[u.id] ? "Hide password" : "Show password"}>
                      {shown[u.id] ? "Hide" : "Show"}
                    </button>
                    <button onClick={() => copyPassword(u)} className="font-semibold text-ink-soft hover:text-ink" aria-label="Copy password">
                      Copy
                    </button>
                  </>
                ) : (
                  <button onClick={() => openEdit(u)} className="font-semibold text-brand hover:underline" title="Set a new password to make it viewable here">
                    Not viewable · set password
                  </button>
                )}
              </span>
            )}
            <span className="text-xs text-muted">{u.lastLoginAt ? `Last login ${new Date(u.lastLoginAt).toLocaleDateString("en-PK")}` : "Never signed in"}</span>
            <span className="rounded-full bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-soft" title="How this user signs in">
              {u.otpMethod === "totp" && u.totpEnabled ? "2FA: app" : "Password sign-in"}
            </span>
            {u.lockedUntil && u.lockedUntil > Date.now() && canManage(u) && (
              <button onClick={() => patchUser(u, { unlock: true }, `${u.username} unlocked`)} className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700 hover:bg-red-100" title="Locked after wrong passwords. Click to unlock.">
                Locked · Unlock
              </button>
            )}
            {u.otpMethod === "totp" && u.totpEnabled && canManage(u) && u.id !== me.id && (
              <button onClick={() => patchUser(u, { resetTwoFactor: true }, `Two-step reset for ${u.username}; next sign-in uses email codes`)} className="rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold hover:border-ink" title="Lost phone? Clears the authenticator app">
                Reset 2FA
              </button>
            )}
            {canManage(u) && u.id !== me.id ? (
              <button onClick={() => toggleActive(u)} role="switch" aria-checked={u.active} className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", u.active ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600")}>
                {u.active ? "Active" : "Deactivated"}
              </button>
            ) : (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">{u.active ? "Active" : "Deactivated"}</span>
            )}
            {canManage(u) && (
              <button
                onClick={() => openEdit(u)}
                className="grid h-9 w-9 place-items-center rounded-md text-ink-soft hover:bg-surface hover:text-ink"
                aria-label={`Edit ${u.username}`}
              >
                <Icon name="edit" size={17} />
              </button>
            )}
            {canManage(u) && u.id !== me.id && (
              <button onClick={() => remove(u)} className="grid h-9 w-9 place-items-center rounded-md text-ink-soft hover:bg-red-50 hover:text-red-600" aria-label={`Delete ${u.username}`}>
                <Icon name="trash" size={17} />
              </button>
            )}
          </li>
        ))}
      </ul>

      <Drawer
        open={Boolean(draft)}
        title={draft?.id ? `Edit @${draft.username}` : "New admin user"}
        onClose={() => setDraft(null)}
        footer={
          <>
            <button onClick={() => setDraft(null)} className="btn-outline">
              Cancel
            </button>
            <button onClick={save} disabled={saving} className="btn-brand min-w-28">
              {saving ? "Saving…" : draft?.id ? "Save user" : "Create user"}
            </button>
          </>
        }
      >
        {draft && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label="Full name" value={draft.name} onChange={(v) => set({ name: v })} />
              <TextInput label="Username" value={draft.username} onChange={(v) => set({ username: v.toLowerCase() })} hint="Used to sign in" autoComplete="off" />
            </div>
            <TextInput label="Email" type="email" value={draft.email} onChange={(v) => set({ email: v })} />
            {draft.role === "staff" && draft.id && !meSuper ? (
              <p className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink-soft">
                <strong>Password:</strong> only a super admin can view or change staff passwords.
              </p>
            ) : draft.role === "staff" ? (
              <div>
                <span className="field-label">{draft.id ? "Password (current; edit to change)" : "Password"}</span>
                <div className="flex gap-2">
                  <input
                    type={showDraftPw ? "text" : "password"}
                    value={draft.password}
                    onChange={(e) => set({ password: e.target.value })}
                    autoComplete="new-password"
                    placeholder={draft.id ? "Leave empty to keep the current password" : "At least 8 characters"}
                    className="field-input font-mono"
                    aria-label="Staff password"
                  />
                  <button type="button" onClick={() => setShowDraftPw((v) => !v)} className="btn-outline shrink-0 px-3">
                    {showDraftPw ? "Hide" : "Show"}
                  </button>
                  <button type="button" onClick={() => (set({ password: generatePassword() }), setShowDraftPw(true))} className="btn-outline shrink-0 px-3">
                    Generate
                  </button>
                </div>
                <span className="field-hint block">
                  Staff can&apos;t change their own password; you set it here and can view it any time.{" "}
                  {draft.id ? "Changing it signs the user out everywhere." : "Share it with them securely (in person or a direct message)."}
                </span>
              </div>
            ) : (
              <TextInput
                label={draft.id ? "Reset password (optional)" : "Password"}
                type="password"
                autoComplete="new-password"
                value={draft.password}
                onChange={(v) => set({ password: v })}
                hint={draft.id ? "Super-admin passwords are never shown. Leave empty to keep it. Only the primary Admin (ADMIN_EMAIL) can use Forgot password." : "At least 8 characters."}
              />
            )}
            <Select
              label="Role"
              value={draft.role}
              onChange={(role) => set({ role })}
              options={[{ value: "staff", label: "Staff: only the permissions below" }, ...(meSuper ? [{ value: "super_admin" as const, label: "Super admin: full access, manages users" }] : [])]}
            />
            {draft.role === "staff" && (
              <div>
                <span className="field-label">Quick presets</span>
                <div className="mb-3 flex flex-wrap gap-2">
                  {ROLE_PRESETS.filter((r) => r.permissions.every(grantable)).map((r) => (
                    <button key={r.name} type="button" onClick={() => set({ permissions: r.permissions })} className="rounded-full border border-line px-3 py-1 text-xs font-semibold hover:border-ink">
                      {r.name}
                    </button>
                  ))}
                </div>
                <span className="field-label">Permissions</span>
                <ul className="space-y-2">
                  {PERMISSIONS.map((p) => (
                    <li key={p}>
                      <label className={cn("flex items-start gap-3 rounded-md border p-3", draft.permissions.includes(p) ? "border-brand bg-brand/5" : "border-line", !grantable(p) && "opacity-50")}>
                        <input
                          type="checkbox"
                          disabled={!grantable(p)}
                          checked={draft.permissions.includes(p)}
                          onChange={(e) => set({ permissions: e.target.checked ? [...draft.permissions, p] : draft.permissions.filter((x) => x !== p) })}
                          className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]"
                        />
                        <span>
                          <span className="block text-sm font-semibold">{PERMISSION_INFO[p].label}</span>
                          <span className="text-xs text-muted">{PERMISSION_INFO[p].description}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {draft.id !== me.id && <Toggle label="Active" hint="Deactivated users can't sign in and are signed out immediately." checked={draft.active} onChange={(v) => set({ active: v })} />}
          </>
        )}
      </Drawer>
    </div>
  );
}
