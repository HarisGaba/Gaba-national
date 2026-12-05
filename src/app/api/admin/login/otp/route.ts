import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { OTP_COOKIE, verifySessionToken } from "@/lib/auth";
import { completeLogin, sendEmailCode } from "@/lib/login-flow";
import { checkEmailCode, verifyTotp } from "@/lib/otp";
import { clientIp, rateLimit, readJson } from "@/lib/api";
import { store, StoreError } from "@/lib/store";

/** Step 2: { code } to finish signing in, or { resend: true } for a new emailed code. */
export async function POST(req: Request) {
  try {
    rateLimit(`otp-ip:${clientIp(req)}`, 20, 10 * 60_000);
    const claims = await verifySessionToken((await cookies()).get(OTP_COOKIE)?.value, "otp");
    if (!claims) throw new StoreError("Your sign-in expired. Please enter your password again.", 401);
    const user = await store.get("users", claims.uid);
    if (!user || !user.active || user.sessionVersion !== claims.v) throw new StoreError("Your sign-in expired. Please enter your password again.", 401);

    const body = await readJson<{ code?: string; resend?: boolean }>(req, 1_000);
    if (body.resend) {
      if (user.otpMethod === "totp" && user.totpSecret) throw new StoreError("Open your authenticator app for the current code.", 400);
      return NextResponse.json({ ok: true, destination: await sendEmailCode(user.id) });
    }

    const code = String(body.code || "");
    if (user.otpMethod === "totp" && user.totpSecret) {
      const step = verifyTotp(user.totpSecret, code, user.totpLastStep ?? 0);
      if (step === null) throw new StoreError("That code isn't right. Check your authenticator app and try again.", 401);
      return completeLogin(req, user, { totpLastStep: step });
    }

    const result = checkEmailCode(user, code);
    if (result === "ok") return completeLogin(req, user, { emailOtp: null });
    if (result === "invalid") {
      await store.transaction("users", (items) => ({
        items: items.map((u) => (u.id === user.id && u.emailOtp ? { ...u, emailOtp: { ...u.emailOtp, attempts: u.emailOtp.attempts + 1 } } : u)),
        result: null,
      }));
      throw new StoreError("That code isn't right. Please try again.", 401);
    }
    throw new StoreError(result === "locked" ? "Too many wrong codes. Request a new code." : "This code has expired. Request a new code.", 401);
  } catch (err) {
    if (err instanceof StoreError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[login-otp]", err);
    return NextResponse.json({ error: "Verification failed. Please try again." }, { status: 500 });
  }
}
