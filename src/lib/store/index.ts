import "server-only";
import path from "node:path";
import { JsonFileStore } from "./json-store";
import type { ContentStore } from "./types";

export { StoreError } from "./types";
export type { ContentStore } from "./types";

export const DATA_DIR = path.resolve(process.cwd(), process.env.DATA_DIR || "data");
export const UPLOADS_DIR = path.join(DATA_DIR, "uploads");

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
