import "server-only";
import { store, StoreError } from "@/lib/store";
import { hashPassword, passwordProblem, publicUser } from "@/lib/admin-session";
import { openPassword, sealPassword } from "@/lib/password-vault";
import { can } from "@/lib/permissions";
import { uid } from "@/lib/utils";
import { PERMISSIONS, type AdminUser, type Permission, type PublicAdminUser } from "@/types/catalog";

interface UserInput {
  username?: unknown;
  name?: unknown;
  email?: unknown;
  role?: unknown;
  permissions?: unknown;
  active?: unknown;
  password?: unknown;
  /** Clear the authenticator app (lost phone); next sign-in uses emailed codes */
  resetTwoFactor?: unknown;
  /** Clear a password lockout */
  unlock?: unknown;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function activeSuperAdmins(users: AdminUser[]) {
  return users.filter((u) => u.role === "super_admin" && u.active).length;
}

/**
 * Validate a create/update from `actor` and return the stored user.
 * Rules: only super admins manage super admins; staff with "users" permission
 * can only grant permissions they hold themselves (never "users"); there is
 * always at least one active super admin; nobody can deactivate themselves.
 */
async function buildUser(input: UserInput, existing: AdminUser | null, actor: AdminUser, all: AdminUser[]): Promise<AdminUser> {
  const actorIsSuper = actor.role === "super_admin";
  if (existing?.role === "super_admin" && !actorIsSuper) throw new StoreError("Only a super admin can edit a super admin", 403);

  const username = (text(input.username, 40) || existing?.username || "").toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) throw new StoreError("Username must be 3–40 characters: letters, numbers, dot, dash or underscore");
  if (all.some((u) => u.id !== existing?.id && u.username.toLowerCase() === username)) throw new StoreError(`The username "${username}" is already taken`, 409);

  const role = input.role === "super_admin" ? "super_admin" : input.role === "staff" ? "staff" : (existing?.role ?? "staff");
  if (role === "super_admin" && !actorIsSuper) throw new StoreError("Only a super admin can create or promote super admins", 403);

  let permissions: Permission[];
  if (role === "super_admin") permissions = [...PERMISSIONS];
  else {
    const requested = Array.isArray(input.permissions) ? input.permissions : (existing?.permissions ?? []);
    permissions = PERMISSIONS.filter((p) => requested.includes(p));
    if (!permissions.length) throw new StoreError("Give the user at least one permission");
    if (!actorIsSuper) {
      const extra = permissions.filter((p) => p === "users" || !can(actor, p));
      if (extra.length) throw new StoreError(`You can't grant permissions you don't have: ${extra.join(", ")}`, 403);
    }
  }

  const active = input.active === undefined ? (existing?.active ?? true) : input.active === true;
  if (existing && existing.id === actor.id && !active) throw new StoreError("You can't deactivate your own account", 400);

  const password = typeof input.password === "string" ? input.password : "";
  if (!existing && !password) throw new StoreError("Set a password for the new user");
  // Staff passwords are managed by super admins; others may only set the first one.
  if (existing && password && !actorIsSuper) throw new StoreError("Only a super admin can change a staff password", 403);
  if (password) {
    const problem = passwordProblem(password);
    if (problem) throw new StoreError(problem);
  }

  const now = new Date().toISOString();
  const user: AdminUser = {
    // Keep fields this form doesn't edit (two-step setup, lockout state…).
    ...(existing ?? {}),
    id: existing?.id ?? uid("user"),
    username,
    name: text(input.name, 80) || existing?.name || username,
    email: input.email === undefined ? (existing?.email ?? "") : text(input.email, 200).toLowerCase(),
    role,
    permissions,
    active,
    passwordHash: password ? await hashPassword(password) : existing!.passwordHash,
    // Staff: keep an encrypted copy so the Admin can view it. Super admins: never.
    passwordVault: role === "super_admin" ? null : password ? sealPassword(password) : (existing?.passwordVault ?? null),
    // A new password (or a deactivation) signs the user out everywhere.
    sessionVersion: (existing?.sessionVersion ?? 0) + (password || (existing && existing.active && !active) ? 1 : 0),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    lastLoginAt: existing?.lastLoginAt ?? null,
    ...(input.resetTwoFactor === true ? { otpMethod: "email" as const, totpSecret: null, totpLastStep: 0, emailOtp: null } : {}),
    ...(input.unlock === true || password ? { failedLogins: 0, lockedUntil: null } : {}),
  };
  if (user.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(user.email)) throw new StoreError("Enter a valid email or leave it empty");
  // Email is a sign-in identifier, so it must be unique.
  if (user.email && all.some((u) => u.id !== user.id && (u.email?.toLowerCase() === user.email || u.username.toLowerCase() === user.email))) {
    throw new StoreError(`The email "${user.email}" is already used by another admin`, 409);
  }
  return user;
}

export async function listUsers(): Promise<PublicAdminUser[]> {
  return (await store.list("users")).map(publicUser);
}

export async function createUser(input: UserInput, actor: AdminUser): Promise<PublicAdminUser> {
  const all = await store.list("users");
  const user = await buildUser(input, null, actor, all);
  const saved = await store.transaction("users", (items) => {
    if (items.some((u) => u.username === user.username)) throw new StoreError(`The username "${user.username}" is already taken`, 409);
    return { items: [...items, user], result: user };
  });
  return publicUser(saved);
}

export async function updateUser(id: string, input: UserInput, actor: AdminUser): Promise<PublicAdminUser> {
  const all = await store.list("users");
  const existing = all.find((u) => u.id === id);
  if (!existing) throw new StoreError("User not found", 404);
  const user = await buildUser(input, existing, actor, all);
  const saved = await store.transaction("users", (items) => {
    const next = items.map((u) => (u.id === id ? user : u));
    if (activeSuperAdmins(next) === 0) throw new StoreError("Keep at least one active super admin", 400);
    return { items: next, result: user };
  });
  return publicUser(saved);
}

export async function deleteUser(id: string, actor: AdminUser): Promise<void> {
  if (id === actor.id) throw new StoreError("You can't delete your own account", 400);
  await store.transaction("users", (items) => {
    const target = items.find((u) => u.id === id);
    if (!target) throw new StoreError("User not found", 404);
    if (target.role === "super_admin" && actor.role !== "super_admin") throw new StoreError("Only a super admin can delete a super admin", 403);
    const next = items.filter((u) => u.id !== id);
    if (activeSuperAdmins(next) === 0) throw new StoreError("Keep at least one active super admin", 400);
    return { items: next, result: null };
  });
}

/** Decrypted staff password for the Users screen. Same rules as editing: no super-admin passwords. */
export async function viewPassword(id: string, actor: AdminUser): Promise<{ password: string | null; reason?: string }> {
  const target = await store.get("users", id);
  if (!target) throw new StoreError("User not found", 404);
  if (target.role === "super_admin") throw new StoreError("Super-admin passwords are never stored in readable form. Use Forgot password to reset.", 403);
  if (actor.role !== "super_admin") throw new StoreError("Only a super admin can view staff passwords", 403);
  const password = openPassword(target.passwordVault);
  if (!password) return { password: null, reason: "Not available (set before passwords were viewable, or the server key changed). Set a new password to view it." };
  console.info(`[users] ${actor.username} viewed the password of ${target.username}`);
  return { password };
}
