import type { CollectionKey, Collections, SiteSettings } from "@/types/catalog";

/**
 * Storage contract for all site content.
 *
 * The storefront and /admin only talk to this interface, so the JSON
 * implementation can be replaced with SQLite, Postgres/Supabase, MongoDB or a
 * headless CMS by writing one new class and switching it in ./index.ts.
 */
export interface ContentStore {
  getSettings(): Promise<SiteSettings>;
  saveSettings(settings: SiteSettings): Promise<SiteSettings>;

  list<K extends CollectionKey>(key: K): Promise<Collections[K][]>;
  get<K extends CollectionKey>(key: K, id: string): Promise<Collections[K] | null>;
  create<K extends CollectionKey>(key: K, item: Collections[K]): Promise<Collections[K]>;
  update<K extends CollectionKey>(key: K, id: string, item: Collections[K]): Promise<Collections[K]>;
  remove<K extends CollectionKey>(key: K, id: string): Promise<void>;
  /** Persist a new order; `ids` lists every item id in display order */
  reorder<K extends CollectionKey>(key: K, ids: string[]): Promise<Collections[K][]>;
  /**
   * Atomic read-modify-write of a whole collection. `fn` gets the current items
   * and returns the new items plus a result; nothing is written if it throws.
   * Used for order numbering and stock changes.
   */
  transaction<K extends CollectionKey, R>(key: K, fn: (items: Collections[K][]) => { items: Collections[K][]; result: R }): Promise<R>;
}

export class StoreError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}
