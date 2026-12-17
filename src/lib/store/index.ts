import "server-only";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import { PERMISSIONS, type AdminUser } from "@/types/catalog";
import { JsonFileStore } from "./json-store";
import type { ContentStore } from "./types";

export { StoreError } from "./types";
export type { ContentStore } from "./types";

/** The data folder shipped with the app (read-only on Vercel). */
// Written so the build's file tracer does not bundle the whole project folder into every
// function; next.config.ts lists the data files each route needs instead.
const projectRoot: string = Reflect.get(process, "cwd").call(process);
const BUNDLED_DATA_DIR = path.resolve(projectRoot, process.env.DATA_DIR || "data");

/**
 * Vercel's filesystem is read-only except /tmp, so on Vercel the JSON files are copied
 * to /tmp/gn-data on cold start and read/written there. users.json (gitignored, so not
 * deployed) is seeded with the env super admin under a FIXED id, so a session cookie
 * stays valid when a request lands on a different instance.
 *
 * /tmp is per instance and temporary: admin edits, orders and new uploads on Vercel are
 * NOT permanent and differ between instances. That's fine for a preview; a real launch
 * needs a VPS (persistent disk) or a database-backed ContentStore.
 *
 * Off Vercel (local, VPS) DATA_DIR is simply ./data (or $DATA_DIR), as before.
 */
function prepareDataDir(): string {
  if (!process.env.VERCEL) return BUNDLED_DATA_DIR;
  try {
    const dir = path.join(os.tmpdir(), "gn-data");
    if (!fs.existsSync(path.join(dir, "settings.json"))) {
      fs.mkdirSync(dir, { recursive: true });
      for (const name of fs.readdirSync(BUNDLED_DATA_DIR)) {
        if (name.endsWith(".json")) fs.copyFileSync(path.join(BUNDLED_DATA_DIR, name), path.join(dir, name));
      }
    }
    const usersFile = path.join(dir, "users.json");
    const password = process.env.ADMIN_PASSWORD || "";
    if (!fs.existsSync(usersFile) && password) {
      // Same username/email rules as envAdmin() in src/lib/admin-session.ts.
      const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
      const fromEmail = email.split("@")[0]?.replace(/[^a-z0-9._-]/g, "").slice(0, 40);
      const username = (process.env.ADMIN_USERNAME || fromEmail || "admin").trim().toLowerCase();
      const salt = randomBytes(16);
      const hash = scryptSync(password, salt, 64);
      const now = new Date().toISOString();
      const admin: AdminUser = {
        id: "user-env-admin",
        username,
        name: "Super Admin",
        email,
        role: "super_admin",
        permissions: [...PERMISSIONS],
        active: true,
        passwordHash: `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`,
        sessionVersion: 1,
        createdAt: now,
        updatedAt: now,
        lastLoginAt: null,
      };
      fs.writeFileSync(usersFile, JSON.stringify([admin], null, 2) + "\n", "utf8");
    }
    return dir;
  } catch (err) {
    console.error("[store] Could not prepare the /tmp data folder, using the bundled data (read-only):", err);
    return BUNDLED_DATA_DIR;
  }
}

export const DATA_DIR = prepareDataDir();
/** Uploaded images are served read-only from the bundle. */
export const UPLOADS_DIR = path.join(BUNDLED_DATA_DIR, "uploads");

/**
 * Pick the storage backend here. To move to a database, implement
 * ContentStore (see ./types.ts) and return it when CONTENT_STORE matches.
 */
function createStore(): ContentStore {
  switch (process.env.CONTENT_STORE || "json") {
    case "json":
      return new JsonFileStore(DATA_DIR);
    default:
      throw new Error(`Unknown CONTENT_STORE "${process.env.CONTENT_STORE}"`);
  }
}

const globalForStore = globalThis as unknown as { __gnStore?: ContentStore };
export const store: ContentStore = globalForStore.__gnStore ?? (globalForStore.__gnStore = createStore());
