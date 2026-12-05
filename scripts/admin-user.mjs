#!/usr/bin/env node
/**
 * Create or update a SUPER ADMIN from the server shell.
 *
 *   npm run admin:user
 *       → uses ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_USERNAME from .env.local (or the environment)
 *   npm run admin:user -- --email=owner@example.com --password="a-strong-password" [--username=owner] [--name="Owner"]
 *
 * Matches an existing admin by email OR username. If found, it is promoted to super admin,
 * re-activated, unlocked, gets the new email/password, and is signed out everywhere.
 * Otherwise a new super admin is created. The running site picks this up on the next request.
 * Use it to set the primary admin, to switch to the client's real credentials, or to recover
 * if everyone is locked out.
 */
import fs from "node:fs/promises";
import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { randomBytes, scrypt as scryptCb } from "node:crypto";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";

const scrypt = promisify(scryptCb);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// .env.local values (without overriding real environment variables)
const envFile = path.join(ROOT, ".env.local");
const fileEnv = existsSync(envFile)
  ? Object.fromEntries(
      readFileSync(envFile, "utf8")
        .split(/\r?\n/)
        .filter((l) => /^\s*\w+\s*=/.test(l))
        .map((l) => {
          const i = l.indexOf("=");
          return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^["']|["']$/g, "")];
        }),
    )
  : {};
const env = (k) => process.env[k] ?? fileEnv[k] ?? "";

const DATA = path.resolve(ROOT, env("DATA_DIR") || "data");
const FILE = path.join(DATA, "users.json");
const PERMISSIONS = ["dashboard", "page_builder", "hero_promo", "products", "categories", "orders", "analytics", "blogs_faqs", "site_settings", "users"];

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const i = a.indexOf("=");
    return i < 0 ? [a.replace(/^--/, ""), "true"] : [a.slice(0, i).replace(/^--/, ""), a.slice(i + 1)];
  }),
);

const email = String(args.email ?? env("ADMIN_EMAIL")).trim().toLowerCase();
const password = String(args.password ?? env("ADMIN_PASSWORD"));
const username = String(args.username ?? (env("ADMIN_USERNAME") || email.split("@")[0] || ""))
  .trim()
  .toLowerCase()
  .replace(/[^a-z0-9._-]/g, "");

const fail = (msg) => {
  console.error(`✗ ${msg}`);
  console.error('Usage: npm run admin:user   (reads ADMIN_EMAIL / ADMIN_PASSWORD from .env.local)');
  console.error('   or: npm run admin:user -- --email=owner@example.com --password="…" [--username=owner] [--name="Owner"]');
  process.exit(1);
};
if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) fail(`"${email}" is not a valid email`);
if (!/^[a-z0-9._-]{3,40}$/.test(username)) fail("Username must be 3–40 characters: letters, numbers, dot, dash or underscore");
if (password.length < 8) fail("Password must be at least 8 characters");

const salt = randomBytes(16);
const hash = `scrypt$${salt.toString("base64")}$${(await scrypt(password, salt, 64)).toString("base64")}`;
const users = JSON.parse(await fs.readFile(FILE, "utf8").catch(() => "[]"));
const now = new Date().toISOString();

const byEmail = email ? users.find((u) => (u.email || "").toLowerCase() === email) : undefined;
const byName = users.find((u) => u.username.toLowerCase() === username);
if (byEmail && byName && byEmail.id !== byName.id) {
  fail(`The email belongs to "${byEmail.username}" but the username "${username}" belongs to another admin. Pass --username=${byEmail.username}.`);
}
const existing = byEmail ?? byName;

if (existing) {
  Object.assign(existing, {
    username,
    email: email || existing.email || "",
    role: "super_admin",
    permissions: PERMISSIONS,
    active: true,
    passwordHash: hash,
    sessionVersion: (existing.sessionVersion || 0) + 1,
    failedLogins: 0,
    lockedUntil: null,
    emailOtp: null,
    updatedAt: now,
    ...(args.name ? { name: args.name } : {}),
  });
} else {
  users.push({
    id: `user-${Date.now().toString(36)}${randomBytes(3).toString("hex")}`,
    username,
    name: args.name || "Super Admin",
    email,
    role: "super_admin",
    permissions: PERMISSIONS,
    active: true,
    passwordHash: hash,
    sessionVersion: 1,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: null,
    otpMethod: "email",
  });
}

await fs.mkdir(DATA, { recursive: true });
const tmp = `${FILE}.${process.pid}.tmp`;
await fs.writeFile(tmp, JSON.stringify(users, null, 2) + "\n");
await fs.rename(tmp, FILE);
console.log(`✓ ${existing ? "Updated" : "Created"} super admin "${username}"${email ? ` <${email}>` : ""}. Sign in at /admin/login with ${email ? "the email" : "the username"} and password; a 6-digit code follows.`);
if (password === "admin@123") console.log("  ⚠ This is the test password. Change it before launch: update .env.local and run `npm run admin:user` again.");
