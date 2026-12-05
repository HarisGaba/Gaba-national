import "server-only";
import { NextResponse } from "next/server";
import { store, StoreError } from "@/lib/store";
import { cookieOptions, createSessionToken, OTP_COOKIE, OTP_TTL_SECONDS, SESSION_COOKIE, SESSION_TTL_SECONDS } from "@/lib/auth";
import { firstAllowedPath, markSignedIn } from "@/lib/admin-session";
import { deliverCode, newEmailCode } from "@/lib/otp";
import { rateLimit } from "@/lib/api";
import type { AdminUser } from "@/types/catalog";

/** Issue the full admin session cookie. */
export async function completeLogin(req: Request, user: AdminUser, patch: Partial<AdminUser> = {}) {
  await markSignedIn(user.id, patch);
  const res = NextResponse.json({ ok: true, home: firstAllowedPath(user) ?? "/admin/account" });
  res.cookies.set(SESSION_COOKIE, await createSessionToken({ uid: user.id, v: user.sessionVersion }), cookieOptions(req, SESSION_TTL_SECONDS));
  res.cookies.set(OTP_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

/** Password was right: start the second-factor step. */
export async function startChallenge(req: Request, user: AdminUser) {
  const method: "totp" | "email" = user.otpMethod === "totp" && user.totpSecret ? "totp" : "email";
  let destination = "your authenticator app";
  if (method === "email") {
    const pending = user.emailOtp;
    if (pending && Date.now() - pending.sentAt < 30_000 && Date.now() < pending.expiresAt && pending.attempts < 5) {
      // Signed in again within seconds (e.g. pressed Back): keep the code we just sent.
      destination = "the same place as a moment ago (use the code we just sent)";
    } else {
      destination = await sendEmailCode(user.id);
    }
  }
  const res = NextResponse.json({ otp: method, destination });
  res.cookies.set(OTP_COOKIE, await createSessionToken({ uid: user.id, v: user.sessionVersion }, "otp"), cookieOptions(req, OTP_TTL_SECONDS));
  return res;
}

/** Generate, store (hashed) and deliver a 6-digit code. */
export async function sendEmailCode(userId: string): Promise<string> {
  const user = await store.get("users", userId);
  if (!user) throw new StoreError("Please sign in again", 401);
  // At most 5 codes per account per 15 minutes (plus the 30 s resend cooldown).
  rateLimit(`otp-send:${user.id}`, 5, 15 * 60_000);
  const { code, record } = newEmailCode(user);
  await store.transaction("users", (items) => ({ items: items.map((u) => (u.id === user.id ? { ...u, emailOtp: record } : u)), result: null }));
  return deliverCode(user, code);
}
