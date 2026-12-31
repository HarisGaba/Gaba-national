import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/*
 * Recoverable copies of STAFF passwords, so the Admin can view them in /admin → Users.
 *
 * - AES-256-GCM. Key: ADMIN_PASSWORD_VAULT_KEY (preferred), else derived from ADMIN_SESSION_SECRET.
 *   The key lives in the server environment, never in /data, so a copy of users.json alone
 *   does not reveal passwords.
 * - Only staff passwords set by an admin are stored; super-admin passwords never are.
 * - Sign-in still checks the scrypt hash; the vault is only for display.
 * - If the key changes, stored copies can't be decrypted: the Admin simply sets a new password.
 */

function key(): Buffer | null {
  const raw = process.env.ADMIN_PASSWORD_VAULT_KEY || (process.env.ADMIN_SESSION_SECRET ? `${process.env.ADMIN_SESSION_SECRET}:password-vault` : "");
  return raw ? createHash("sha256").update(raw).digest() : null;
}

export function vaultAvailable(): boolean {
  return key() !== null;
}

/** "v1:<iv>:<tag>:<ciphertext>" (base64url) */
export function sealPassword(password: string): string | null {
  const k = key();
  if (!k) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const enc = Buffer.concat([cipher.update(password, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), enc.toString("base64url")].join(":");
}

export function openPassword(sealed: string | null | undefined): string | null {
  const k = key();
  if (!k || !sealed) return null;
  const [v, iv, tag, data] = sealed.split(":");
  if (v !== "v1" || !iv || !tag || !data) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null; // key changed or data tampered with
  }
}

/** Random, easy-to-read password for staff: e.g. "Gne-7kq4-m9xt-2pwz" */
export function generatePassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const block = () => Array.from(randomBytes(4), (b) => alphabet[b % alphabet.length]).join("");
  return `Gne-${block()}-${block()}-${block()}`;
}
