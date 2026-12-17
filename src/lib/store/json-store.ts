import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import type { CollectionKey, Collections, SiteSettings } from "@/types/catalog";
import { StoreError, type ContentStore } from "./types";

/**
 * File-backed store: one JSON file per collection in DATA_DIR (default ./data).
 *  - Reads are cached in memory and invalidated by file mtime, so hand edits
 *    and scripts (e.g. npm run admin:user) show up without a restart.
 *  - Writes are serialized through a queue and written atomically
 *    (temp file + rename), so a crash can't leave half a file behind.
 * Suits a single server (VPS, Docker, `next start`). For serverless hosts with
 * a read-only filesystem, use a database-backed ContentStore instead.
 */
export class JsonFileStore implements ContentStore {
  private cache = new Map<string, { mtimeMs: number; data: unknown }>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private dir: string) {}

  private file(name: string) {
    return path.join(this.dir, `${name}.json`);
  }

  private async read<T>(name: string, fallback: T): Promise<T> {
    const file = this.file(name);
    let stat;
    try {
      stat = await fs.stat(file);
    } catch {
      return fallback;
    }
    const hit = this.cache.get(name);
    if (hit && hit.mtimeMs === stat.mtimeMs) return structuredClone(hit.data) as T;
    const data = JSON.parse(await fs.readFile(file, "utf8")) as T;
    this.cache.set(name, { mtimeMs: stat.mtimeMs, data });
    return structuredClone(data);
  }

  private write<T>(name: string, data: T): Promise<void> {
    const run = async () => {
      await fs.mkdir(this.dir, { recursive: true });
      const file = this.file(name);
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
      await fs.rename(tmp, file);
      this.cache.delete(name);
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  transaction<K extends CollectionKey, R>(key: K, fn: (items: Collections[K][]) => { items: Collections[K][]; result: R }) {
    return this.mutate(key, [] as Collections[K][], (items) => {
      const { items: data, result } = fn(items);
      return { data, result };
    });
  }

  /** Read-modify-write under the write queue so concurrent edits don't clobber each other. */
  private mutate<T, R>(name: string, fallback: T, fn: (data: T) => { data: T; result: R }): Promise<R> {
    const run = async () => {
      const current = await this.read<T>(name, fallback);
      const { data, result } = fn(current);
      await fs.mkdir(this.dir, { recursive: true });
      const file = this.file(name);
      const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(data, null, 2) + "\n", "utf8");
      await fs.rename(tmp, file);
      this.cache.delete(name);
      return result;
    };
    const next = this.queue.then(run, run);
    this.queue = next.catch(() => undefined);
    return next;
  }

  async getSettings(): Promise<SiteSettings> {
    const s = await this.read<SiteSettings | null>("settings", null);
    if (!s) throw new StoreError("data/settings.json is missing", 500);
    // Older data files have no brand list.
    return { ...s, brands: Array.isArray(s.brands) ? s.brands : [] };
  }

  async saveSettings(settings: SiteSettings) {
    await this.write("settings", settings);
    return settings;
  }

  list<K extends CollectionKey>(key: K) {
    return this.read<Collections[K][]>(key, []);
  }

  async get<K extends CollectionKey>(key: K, id: string) {
    const items = await this.list(key);
    return items.find((i) => i.id === id) ?? null;
  }

  create<K extends CollectionKey>(key: K, item: Collections[K]) {
    return this.mutate(key, [] as Collections[K][], (items) => {
      if (items.some((i) => i.id === item.id)) throw new StoreError(`An item with id "${item.id}" already exists`, 409);
      return { data: [...items, item], result: item };
    });
  }

  update<K extends CollectionKey>(key: K, id: string, item: Collections[K]) {
    return this.mutate(key, [] as Collections[K][], (items) => {
      const idx = items.findIndex((i) => i.id === id);
      if (idx === -1) throw new StoreError("Item not found", 404);
      const next = [...items];
      next[idx] = { ...item, id };
      return { data: next, result: next[idx] };
    });
  }

  remove<K extends CollectionKey>(key: K, id: string) {
    return this.mutate(key, [] as Collections[K][], (items) => {
      if (!items.some((i) => i.id === id)) throw new StoreError("Item not found", 404);
      return { data: items.filter((i) => i.id !== id), result: undefined };
    });
  }

  reorder<K extends CollectionKey>(key: K, ids: string[]) {
    return this.mutate(key, [] as Collections[K][], (items) => {
      const byId = new Map(items.map((i) => [i.id, i]));
      const ordered = ids.map((id) => byId.get(id)).filter(Boolean) as Collections[K][];
      const rest = items.filter((i) => !ids.includes(i.id));
      const next = [...ordered, ...rest].map((item, order) =>
        "order" in (item as object) ? { ...item, order } : item,
      );
      return { data: next, result: next };
    });
  }
}
