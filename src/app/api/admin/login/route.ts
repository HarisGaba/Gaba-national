import { NextResponse } from "next/server";
import { hasSessionSecret } from "@/lib/auth";
import { authenticate, loginAvailable } from "@/lib/admin-session";
import { completeLogin, startChallenge } from "@/lib/login-flow";
import { otpRequired } from "@/lib/otp";
import { clientIp, rateLimit, readJson } from "@/lib/api";
import { StoreError } from "@/lib/store";

/** Email/username + password. Returns { otp } only when a second factor applies (authenticator app, or ADMIN_LOGIN_OTP=required). */
export async function POST(req: Request) {
  try {
    if (!hasSessionSecret() || !(await loginAvailable())) {
      return NextResponse.json(
        { error: "Admin login is not configured: set ADMIN_SESSION_SECRET, plus ADMIN_PASSWORD for the first sign-in, in .env.local and restart the server." },
        { status: 503 },
      );
    }
    const ip = clientIp(req);
    rateLimit(`login-ip:${ip}`, Number(process.env.RATE_LIMIT_LOGIN_PER_10MIN || 30), 10 * 60_000);
    const body = await readJson<{ username?: string; password?: string }>(req, 2_000);
    const username = String(body.username || "").slice(0, 60);
    rateLimit(`login-user:${username.toLowerCase()}`, 20, 60 * 60_000);

    const result = await authenticate(username, String(body.password || "").slice(0, 200));
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: result.status });
    const u = result.user;
    // Password-only sign-in, unless this user turned on an authenticator app,
    // or ADMIN_LOGIN_OTP=required asks everyone for an emailed code.
    if ((u.otpMethod === "totp" && u.totpSecret) || otpRequired()) return startChallenge(req, u);
    return completeLogin(req, u);
  } catch (err) {
    if (err instanceof StoreError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error("[login]", err);
    return NextResponse.json({ error: "Sign-in failed. Please try again." }, { status: 500 });
  }
}
