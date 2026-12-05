import "server-only";
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { store, StoreError } from "@/lib/store";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { can, PERMISSION_INFO } from "@/lib/permissions";
import { PERMISSIONS, type AdminUser, type Permission, type PublicAdminUser } from "@/types/catalog";
import { uid } from "@/lib/utils";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

/* ---------------- passwords ---------------- */

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltB64, hashB64] = stored.split("$");
  if (scheme !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scrypt(password, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(actual, expected);
}

export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 200) return "Password is too long";
  return null;
}

export function publicUser(u: AdminUser): PublicAdminUser {
  const { passwordHash: _h, sessionVersion: _v, totpSecret, emailOtp: _e, totpLastStep: _t, passwordVault, ...rest } = u;
  return { ...rest, totpEnabled: Boolean(totpSecret), passwordViewable: u.role === "staff" && Boolean(passwordVault) };
}

/** Lockout after repeated wrong passwords: 5 tries, then 15 min, doubling up to 24 h. */
const LOCK_AFTER = 5;
function lockMinutes(failures: number) {
  return Math.min(24 * 60, 15 * 2 ** Math.max(0, failures - LOCK_AFTER));
}

/* ---------------- login ---------------- */

/** Can anyone sign in at all? (users exist, or env bootstrap credentials are set) */
export async function loginAvailable(): Promise<boolean> {
  return (await store.list("users")).length > 0 || Boolean(process.env.ADMIN_PASSWORD);
}

/** Primary admin from the environment (first-run bootstrap and `npm run admin:user`). */
export function envAdmin() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const fromEmail = email.split("@")[0]?.replace(/[^a-z0-9._-]/g, "").slice(0, 40);
  const username = (process.env.ADMIN_USERNAME || fromEmail || "admin").trim().toLowerCase();
  return { email, username, password: process.env.ADMIN_PASSWORD || "" };
}

/**
 * The primary Admin: the active super admin whose email is ADMIN_EMAIL. Only this
 * account may use "Forgot password" (email code); everyone else is reset by them.
 */
export function isPrimaryAdmin(user: Pick<AdminUser, "role" | "email" | "active">): boolean {
  const email = envAdmin().email;
  return Boolean(email) && user.role === "super_admin" && user.active && (user.email || "").toLowerCase() === email;
}

/** Find an admin by username or email (both case-insensitive). */
export function findUser(users: AdminUser[], identifier: string): AdminUser | undefined {
  const id = identifier.trim().toLowerCase();
  if (!id) return undefined;
  return users.find((u) => u.username.toLowerCase() === id) ?? users.find((u) => u.email && u.email.toLowerCase() === id);
}

/**
 * Check credentials. Sign in with username OR email. On a fresh install (no users yet)
 * ADMIN_EMAIL / ADMIN_USERNAME + ADMIN_PASSWORD from the environment create the first super admin.
 */
export type AuthResult = { user: AdminUser } | { error: string; status: number };

export async function authenticate(username: string, password: string): Promise<AuthResult> {
  const fail: AuthResult = { error: "Wrong email/username or password, or the account is deactivated", status: 401 };
  const users = await store.list("users");
  const name = username.trim().toLowerCase();

  if (users.length === 0) {
    const env = envAdmin();
    const envUser = env.username;
    const envPass = env.password;
    if (!envPass || (name !== envUser && (!env.email || name !== env.email)) || password !== envPass) {
      await verifyPassword(password, "scrypt$AAAAAAAAAAAAAAAAAAAAAA==$" + "A".repeat(86)); // even out timing
      return fail;
    }
    const now = new Date().toISOString();
    const first: AdminUser = {
      id: uid("user"),
      username: envUser,
      name: "Super Admin",
      email: env.email,
      role: "super_admin",
      permissions: [...PERMISSIONS],
      active: true,
      passwordHash: await hashPassword(envPass),
      sessionVersion: 1,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: now,
    };
    // Re-check inside the transaction so two simultaneous first logins don't create two admins.
    const created = await store.transaction("users", (items) => {
      if (items.length > 0) throw new StoreError("Please sign in again", 409);
      return { items: [first], result: first };
    });
    return { user: created };
  }

  const user = findUser(users, name);
  if (user?.lockedUntil && user.lockedUntil > Date.now()) {
    const mins = Math.ceil((user.lockedUntil - Date.now()) / 60_000);
    return { error: `Too many wrong passwords. This account is locked for ${mins} more minute${mins === 1 ? "" : "s"}.`, status: 423 };
  }
  const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyPassword(password, users[0].passwordHash).then(() => false);
  if (!user) return fail;
  if (!ok) {
    await store.transaction("users", (items) => ({
      items: items.map((u) => {
        if (u.id !== user.id) return u;
        const failedLogins = (u.failedLogins ?? 0) + 1;
        return { ...u, failedLogins, lockedUntil: failedLogins >= LOCK_AFTER ? Date.now() + lockMinutes(failedLogins) * 60_000 : null };
      }),
      result: null,
    }));
    return fail;
  }
  if (!user.active) return fail;
  if (user.failedLogins) {
    await store.transaction("users", (items) => ({ items: items.map((u) => (u.id === user.id ? { ...u, failedLogins: 0, lockedUntil: null } : u)), result: null }));
  }
  return { user };
}

/** Record a completed sign-in (after OTP). */
export async function markSignedIn(userId: string, patch: Partial<AdminUser> = {}) {
  const now = new Date().toISOString();
  await store.transaction("users", (items) => ({ items: items.map((u) => (u.id === userId ? { ...u, ...patch, lastLoginAt: now, failedLogins: 0, lockedUntil: null } : u)), result: null }));
}

/* ---------------- sessions & permissions ---------------- */

/** The signed-in, active admin for this request, or null. */
export async function getSessionUser(): Promise<AdminUser | null> {
  const claims = await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const user = await store.get("users", claims.uid);
  if (!user || !user.active || user.sessionVersion !== claims.v) return null;
  return user;
}

/** For API routes: returns the user or throws 401/403. Pass several permissions to allow any of them. */
export async function requireApi(permission: Permission | Permission[]): Promise<AdminUser> {
  const user = await getSessionUser();
  if (!user) throw new StoreError("Not signed in", 401);
  const needed = Array.isArray(permission) ? permission : [permission];
  if (!needed.some((p) => can(user, p))) {
    throw new StoreError(`You don't have permission for ${needed.map((p) => PERMISSION_INFO[p].label).join(" / ")}`, 403);
  }
  return user;
}

/** For admin pages: redirects to login, or to the "no access" page. */
export async function requirePage(permission: Permission): Promise<AdminUser> {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (!can(user, permission)) redirect(`/admin/forbidden?need=${permission}`);
  return user;
}

export function firstAllowedPath(user: AdminUser): string | null {
  const p = PERMISSIONS.find((perm) => can(user, perm));
  return p ? PERMISSION_INFO[p].path : null;
}
