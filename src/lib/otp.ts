import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { DATA_DIR, StoreError } from "@/lib/store";
import type { AdminUser } from "@/types/catalog";

/*
 * Second-factor codes for /admin sign-in.
 *
 *   ADMIN_OTP           "required" (default) | "off"   — off skips the OTP step (emergencies only)
 *   ADMIN_OTP_PROVIDER  how emailed codes are delivered:
 *                         "auto"    — (default) SMTP when SMTP_HOST is set, otherwise "file" in development / "console" in production
 *                         "smtp"    — send with SMTP_HOST / SMTP_PORT / SMTP_USER / SMTP_PASS / SMTP_FROM
 *                         "console" — print to the server log
 *                         "file"    — print + append to data/dev-otp-outbox.jsonl (local dev & tests)
 *
 * In development every code is ALSO copied to data/dev-otp-outbox.jsonl, even when it is emailed,
 * so local testing never waits on an inbox. If SMTP fails, the code goes to the server log
 * (and the outbox in development) so a mail problem can't lock admins out.
 * Users with an authenticator app (TOTP, RFC 6238) never need delivery.
 */

export const OTP_TTL_MS = 10 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;
const RESEND_COOLDOWN_MS = 30_000;
const IS_DEV = process.env.NODE_ENV !== "production";
/** Copy every code to data/dev-otp-outbox.jsonl: always in development; on a production build only
 *  when ADMIN_OTP_DEV_OUTBOX=true (local testing of `npm start`; never set this on a live server). */
const MIRROR_OUTBOX = IS_DEV || process.env.ADMIN_OTP_DEV_OUTBOX === "true";

/**
 * Emailed code on EVERY sign-in: off by default (password-only sign-in).
 * Set ADMIN_LOGIN_OTP=required to turn it back on for everyone.
 * Users who enabled an authenticator app in My account are always asked for its code.
 */
export function otpRequired(): boolean {
  return (process.env.ADMIN_LOGIN_OTP || "off").toLowerCase() === "required";
}

export function otpProvider(): "smtp" | "console" | "file" {
  const p = (process.env.ADMIN_OTP_PROVIDER || "auto").toLowerCase();
  if (p === "smtp" || p === "console" || p === "file") return p;
  if (process.env.SMTP_HOST) return "smtp";
  return IS_DEV ? "file" : "console";
}

/** True when SMTP is selected and has the minimum settings to send. */
export function smtpConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/* ---------------- TOTP (authenticator apps) ---------------- */

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += B32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function newTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function totpCode(secret: string, step: number): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", base32Decode(secret)).update(counter).digest();
  const offset = h[h.length - 1] & 15;
  const bin = ((h[offset] & 0x7f) << 24) | (h[offset + 1] << 16) | (h[offset + 2] << 8) | h[offset + 3];
  return String(bin % 1_000_000).padStart(6, "0");
}

export const currentStep = (now = Date.now()) => Math.floor(now / 30_000);

/** Returns the matching time-step (±1 step for clock drift), or null. Steps ≤ lastStep are rejected (no replay). */
export function verifyTotp(secret: string, code: string, lastStep = 0): number | null {
  const c = code.replace(/\s/g, "");
  if (!/^\d{6}$/.test(c)) return null;
  const now = currentStep();
  for (const step of [now - 1, now, now + 1]) {
    if (step <= lastStep) continue;
    const expected = totpCode(secret, step);
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(c))) return step;
  }
  return null;
}

export function otpauthUri(secret: string, username: string, issuer = "Sind Radio House Admin"): string {
  const label = encodeURIComponent(`${issuer}:${username}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

/* ---------------- Emailed codes ---------------- */

function hashCode(userId: string, code: string): string {
  const key = process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_PASSWORD || "gn-otp";
  return createHmac("sha256", key).update(`${userId}:${code}`).digest("base64url");
}

export function newEmailCode(user: AdminUser): { code: string; record: NonNullable<AdminUser["emailOtp"]> } {
  const now = Date.now();
  if (user.emailOtp && now - user.emailOtp.sentAt < RESEND_COOLDOWN_MS) {
    throw new StoreError("A code was just sent. Please wait 30 seconds before asking for another.", 429);
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  return { code, record: { hash: hashCode(user.id, code), expiresAt: now + OTP_TTL_MS, attempts: 0, sentAt: now } };
}

export function checkEmailCode(user: AdminUser, code: string): "ok" | "invalid" | "expired" | "locked" {
  const rec = user.emailOtp;
  if (!rec) return "expired";
  if (rec.attempts >= OTP_MAX_ATTEMPTS) return "locked";
  if (Date.now() > rec.expiresAt) return "expired";
  const a = Buffer.from(hashCode(user.id, code.replace(/\s/g, "")));
  const b = Buffer.from(rec.hash);
  return a.length === b.length && timingSafeEqual(a, b) ? "ok" : "invalid";
}

export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return "your email";
  return `${name.slice(0, 2)}${"•".repeat(Math.max(1, name.length - 2))}@${domain}`;
}

/** Deliver an emailed code. Returns a description of where it went (shown on the login screen). */
export async function deliverCode(user: AdminUser, code: string): Promise<string> {
  const provider = otpProvider();
  const who = user.email || user.username;
  const logLine = `[admin-otp] sign-in code for ${who}: ${code} (valid 10 minutes)`;

  // Development: always keep a copy in the outbox so local testing never waits on an inbox.
  const writeOutbox = async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.appendFile(path.join(DATA_DIR, "dev-otp-outbox.jsonl"), JSON.stringify({ at: new Date().toISOString(), username: user.username, email: user.email || null, code }) + "\n");
  };
  if (MIRROR_OUTBOX || provider === "file") await writeOutbox();

  if (provider === "smtp" && user.email) {
    try {
      await sendMail(user.email, codeMessage(code));
      return MIRROR_OUTBOX ? `an email to ${maskEmail(user.email)} (dev copy in data/dev-otp-outbox.jsonl)` : `an email to ${maskEmail(user.email)}`;
    } catch (err) {
      // Never lock admins out because of a mail problem: fall back to the server log.
      console.error(`[admin-otp] email to ${maskEmail(user.email)} failed: ${(err as Error).message}`);
      console.info(logLine);
      return "the server log (the email could not be sent: check the SMTP settings)";
    }
  }

  console.info(logLine);
  if (provider === "smtp" && !user.email) return "the server log (this account has no email address; add one under My account)";
  return provider === "file" ? "the server log / data/dev-otp-outbox.jsonl (development mode)" : "the server log";
}

let transporter: import("nodemailer").Transporter | null = null;

type Mail = { subject: string; text: string; html: string };

async function sendMail(to: string, mail: Mail) {
  if (!smtpConfigured()) throw new Error("SMTP_HOST, SMTP_USER and SMTP_PASS must all be set");
  if (!transporter) {
    const nodemailer = await import("nodemailer");
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465, // 465 = implicit TLS; 587 = STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 15_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  }
  const from = process.env.SMTP_FROM || `Sind Radio House Admin <${process.env.SMTP_USER}>`;
  await transporter.sendMail({ from, to, ...mail });
}

function codeMessage(code: string): Mail {
  return {
    subject: `${code} is your Sind Radio House admin sign-in code`,
    text: `Your Sind Radio House admin sign-in code is ${code}.

It expires in 10 minutes. If you didn't try to sign in, change your password and tell your super admin.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
<p style="margin:0 0 8px;color:#1f3c99;font-weight:800;letter-spacing:1px">SRH · Sind Radio House Admin</p>
<p style="margin:0 0 16px;color:#333">Your sign-in code:</p>
<p style="margin:0 0 16px;font-size:32px;font-weight:700;letter-spacing:8px;color:#111">${code}</p>
<p style="margin:0;color:#666;font-size:13px">It expires in 10 minutes. If you didn't try to sign in, change your password and tell your super admin.</p>
</div>`,
  };
}

/** Send a test email to check the SMTP settings. Throws with the mail server's error message. */
export async function sendTestEmail(to: string) {
  transporter = null; // pick up changed settings
  await sendMail(to, {
    subject: "Sind Radio House admin: SMTP test",
    text: "SMTP is working. Sign-in codes will be delivered to this inbox.",
    html: '<p style="font-family:Arial,sans-serif">SMTP is working. Sign-in codes will be delivered to this inbox.</p>',
  });
}
