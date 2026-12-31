// The shops for sale in the APP database: `shopsales`, one private document per advert.
import { createHash } from "node:crypto";
import { appConnection } from "../appdb";
import type { ShopSale } from "./types";

export const SHOP_SALES = "shopsales";
export const SHOP_SALE_METAS = "shopsalemetas";
export const SHOP_SALE_META_KEY = "uy";

/** Days an advert counts after the last run that saw it: the ones of the rental directory. */
export const SHOP_SALE_FRESH_DAYS = 10;
const KEEP_DAYS = 60;
/** A run that brought fewer than this share of what is stored is an outage of the portals. */
const THIN_RUN = 0.4;
const BATCH = 300;

export type StoredShopSale = ShopSale & { hash: string; firstSeen: string; lastSeen: string };
type Known = Pick<StoredShopSale, "id" | "hash" | "firstSeen" | "lastSeen">;

const collection = (name: string) => appConnection().collection(name);
export const daysAgo = (now: string, days: number): string => new Date(Date.parse(now) - days * 86_400_000).toISOString();

export interface ShopSaleChanges {
  changed: StoredShopSale[];
  same: string[];
}
/** Only what is new or different is written; the rest just moves its date. Throws when the run is too thin to believe. */
export function shopSaleChanges(rows: readonly ShopSale[], stored: readonly Known[], now: string): ShopSaleChanges {
  const since = daysAgo(now, SHOP_SALE_FRESH_DAYS), fresh = stored.filter((row) => row.lastSeen >= since).length;
  if (!rows.length || rows.length < fresh * THIN_RUN) throw new Error(`${rows.length} locales en venta contra ${fresh} vigentes: se conservan los anteriores`);
  const before = new Map(stored.map((row) => [row.id, row]));
  const out: ShopSaleChanges = { changed: [], same: [] };
  for (const row of rows) {
    const hash = createHash("sha1").update(JSON.stringify(row)).digest("base64").slice(0, 16), known = before.get(row.id);
    if (known?.hash === hash) out.same.push(row.id);
    else out.changed.push({ ...row, hash, firstSeen: known?.firstSeen ?? now, lastSeen: now });
  }
  return out;
}

export async function loadKnownShopSales(): Promise<Known[]> {
  return collection(SHOP_SALES).find({}, { projection: { _id: 0, id: 1, hash: 1, firstSeen: 1, lastSeen: 1 }, maxTimeMS: 30_000 }).toArray() as unknown as Promise<Known[]>;
}
export async function loadShopSales(now: string): Promise<ShopSale[]> {
  return collection(SHOP_SALES)
    .find({ lastSeen: { $gte: daysAgo(now, SHOP_SALE_FRESH_DAYS) } }, { projection: { _id: 0, hash: 0, firstSeen: 0, lastSeen: 0 }, maxTimeMS: 30_000 })
    .toArray() as unknown as Promise<ShopSale[]>;
}

/** When the portals were last read, and which of them answered. */
export interface ShopSaleMeta {
  generatedAt: string;
  sources: { ok: boolean }[];
}
export async function loadShopSaleMeta(): Promise<ShopSaleMeta | null> {
  return collection(SHOP_SALE_METAS).findOne({ key: SHOP_SALE_META_KEY }, { projection: { _id: 0, generatedAt: 1, "sources.ok": 1 }, maxTimeMS: 30_000 }) as unknown as Promise<ShopSaleMeta | null>;
}

export async function saveShopSales({ changed, same }: ShopSaleChanges, meta: Record<string, unknown>, now: string): Promise<void> {
  const sales = collection(SHOP_SALES), metas = collection(SHOP_SALE_METAS);
  await sales.createIndex({ id: 1 }, { unique: true });
  await sales.createIndex({ lastSeen: 1 });
  await metas.createIndex({ key: 1 }, { unique: true });
  for (let from = 0; from < changed.length; from += BATCH)
    await sales.bulkWrite(changed.slice(from, from + BATCH).map((row) => ({ replaceOne: { filter: { id: row.id }, replacement: row, upsert: true } })), { ordered: false });
  if (same.length) await sales.updateMany({ id: { $in: same } }, { $set: { lastSeen: now } });
  await sales.deleteMany({ lastSeen: { $lt: daysAgo(now, KEEP_DAYS) } });
  await metas.replaceOne({ key: SHOP_SALE_META_KEY }, { key: SHOP_SALE_META_KEY, ...meta }, { upsert: true });
}
