import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { cookieOptions, createSessionToken, OTP_TTL_SECONDS, verifySessionToken } from "@/lib/auth";
import { hashPassword, isPrimaryAdmin, passwordProblem } from "@/lib/admin-session";
import { sendEmailCode } from "@/lib/login-flow";
import { checkEmailCode } from "@/lib/otp";
import { clientIp, rateLimit, readJson } from "@/lib/api";
import { store, StoreError } from "@/lib/store";

const RESET_COOKIE = "gn_admin_reset";
const STAFF_MESSAGE = "Forgot password is only for the Admin account. Staff passwords are managed by the Admin in /admin → Users: ask your admin to reset yours.";
const OTHER_SUPER_MESSAGE = "Forgot password is only for the primary Admin account. Ask the Admin to set a new password for you in /admin → Users.";

/**
 * Forgot password: the PRIMARY ADMIN ONLY (the super admin whose email is ADMIN_EMAIL).
 *   { action: "request", email }                   → 6-digit code to the admin's email (server log / dev outbox fallback)
 *   { action: "reset", code, newPassword }          → verify the code and set the new password
 * Staff and other super admins are refused with a clear message; the Admin sets their passwords in /admin → Users.
 */
export async function POST(req: Request) {
  try {
    rateLimit(`pwreset-ip:${clientIp(req)}`, 15, 15 * 60_000);
    const body = await readJson<{ action?: string; email?: string; code?: string; newPassword?: string }>(req, 2_000);

    if (body.action === "request") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new StoreError("Enter the Admin email address");
      const user = (await store.list("users")).find((u) => (u.email || "").toLowerCase() === email);
      if (!user) throw new StoreError(`No Admin account uses that email. ${STAFF_MESSAGE.split(". ").slice(1).join(". ")}`, 404);
      if (user.role !== "super_admin") throw new StoreError(STAFF_MESSAGE, 403);
      if (!user.active) throw new StoreError("This account is deactivated.", 403);
      if (!isPrimaryAdmin(user)) throw new StoreError(OTHER_SUPER_MESSAGE, 403);

      const pending = user.emailOtp;
      const destination =
        pending && Date.now() - pending.sentAt < 30_000 && Date.now() < pending.expiresAt ? "the same place as a moment ago (use the code we just sent)" : await sendEmailCode(user.id);
      const res = NextResponse.json({ ok: true, destination });
      res.cookies.set(RESET_COOKIE, await createSessionToken({ uid: user.id, v: user.sessionVersion }, "reset"), cookieOptions(req, OTP_TTL_SECONDS));
      return res;
    }

    if (body.action === "reset") {
      const claims = await verifySessionToken((await cookies()).get(RESET_COOKIE)?.value, "reset");
      if (!claims) throw new StoreError("This reset has expired. Start again with your email.", 401);
      const user = await store.get("users", claims.uid);
      if (!user || !isPrimaryAdmin(user) || user.sessionVersion !== claims.v) throw new StoreError("This reset has expired. Start again with your email.", 401);

      const result = checkEmailCode(user, String(body.code || ""));
      if (result !== "ok") {
        if (result === "invalid") {
          await store.transaction("users", (items) => ({
            items: items.map((u) => (u.id === user.id && u.emailOtp ? { ...u, emailOtp: { ...u.emailOtp, attempts: u.emailOtp.attempts + 1 } } : u)),
            result: null,
          }));
        }
        throw new StoreError(result === "invalid" ? "That code isn't right." : result === "locked" ? "Too many wrong codes. Request a new code." : "This code has expired. Request a new code.", 401);
      }
      const newPassword = String(body.newPassword || "");
      const problem = passwordProblem(newPassword);
      if (problem) throw new StoreError(problem);

      const hash = await hashPassword(newPassword);
      await store.transaction("users", (items) => ({
        items: items.map((u) =>
          u.id === user.id
            ? { ...u, passwordHash: hash, passwordVault: null, sessionVersion: u.sessionVersion + 1, emailOtp: null, failedLogins: 0, lockedUntil: null, updatedAt: new Date().toISOString() }
            : u,
        ),
        result: null,
      }));
      console.info(`[admin] password reset by email code for ${user.email}`);
      const res = NextResponse.json({ ok: true });
      res.cookies.set(RESET_COOKIE, "", { path: "/", maxAge: 0 });
      return res;
    }

    throw new StoreError("Unknown action");
  } catch (err) {
    if (err instanceof StoreError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[password-reset]", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
