import QRCode from "qrcode";
import { store, StoreError } from "@/lib/store";
import { handle, readJson } from "@/lib/api";
import { getSessionUser, publicUser, verifyPassword } from "@/lib/admin-session";
import { newTotpSecret, otpauthUri, verifyTotp } from "@/lib/otp";
import type { AdminUser } from "@/types/catalog";

/**
 * Second-factor settings for the signed-in user.
 *   { action: "start" }                       → new secret + QR code to scan
 *   { action: "confirm", secret, code }       → switch to authenticator app
 *   { action: "use-email", password }         → switch back to emailed codes
 *   { action: "set-email", email, password }  → change the address codes go to
 */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await getSessionUser();
    if (!user) throw new StoreError("Not signed in", 401);
    const body = await readJson<{ action?: string; secret?: string; code?: string; password?: string; email?: string }>(req, 2_000);
    const save = (patch: Partial<AdminUser>) =>
      store.transaction("users", (items) => {
        const next = items.map((u) => (u.id === user.id ? { ...u, ...patch, updatedAt: new Date().toISOString() } : u));
        return { items: next, result: publicUser(next.find((u) => u.id === user.id)!) };
      });

    switch (body.action) {
      case "start": {
        const secret = newTotpSecret();
        const uri = otpauthUri(secret, user.username);
        return { secret, uri, qr: await QRCode.toString(uri, { type: "svg", margin: 1, width: 200 }) };
      }
      case "confirm": {
        const secret = String(body.secret || "");
        if (!/^[A-Z2-7]{32}$/.test(secret)) throw new StoreError("Start the setup again");
        const step = verifyTotp(secret, String(body.code || ""));
        if (step === null) throw new StoreError("That code doesn't match. Check the time on your phone and try the newest code.");
        return save({ otpMethod: "totp", totpSecret: secret, totpLastStep: step });
      }
      case "use-email": {
        if (!(await verifyPassword(String(body.password || ""), user.passwordHash))) throw new StoreError("Your password is wrong");
        return save({ otpMethod: "email", totpSecret: null, totpLastStep: 0 });
      }
      case "set-email": {
        if (!(await verifyPassword(String(body.password || ""), user.passwordHash))) throw new StoreError("Your password is wrong");
        const email = String(body.email || "").trim().toLowerCase();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new StoreError("Enter a valid email address");
        if (email && (await store.list("users")).some((u) => u.id !== user.id && u.email?.toLowerCase() === email)) throw new StoreError("That email is already used by another admin", 409);
        return save({ email });
      }
      default:
        throw new StoreError("Unknown action");
    }
  });
}
