// The texts other jobs already keep raw and private, for the adverts the site publishes: the hourly pass of
// sync_advert_contacts.ts runs it after the sellers' phones are safe.
import { appConnection } from "../appdb";
import { advertDescriptionId, forgetAdvertDescriptions, saveAdvertDescriptions, type AdvertDescription } from "./store";

type Row = Record<string, any>;

interface TextSource {
  collection: string;
  /** Path of the text and field with the advert's key in `collection`. */
  text: string;
  key: string;
  /** Public collections (and their key) whose adverts may show it, the closed copies included. */
  published: ReadonlyArray<readonly [collection: string, key: string]>;
  /** Only these keys: the texts of the stores are written by their own harvests, and two writers would take turns. */
  only?: RegExp;
}

export const DESCRIPTION_SOURCES: readonly TextSource[] = [
  { collection: "carlistings", text: "detail.description", key: "key", published: [["carcatalog", "key"], ["carclosed", "key"]] },
  { collection: "carnewlistings", text: "detail.description", key: "key", published: [["carnewcatalog", "key"]] },
  { collection: "motolistings", text: "detail.description", key: "key", published: [["motocatalog", "key"], ["motoclosed", "key"]] },
  { collection: "equiparspecs", text: "description", key: "listingId", published: [["equiparlistings", "listingId"]], only: /^ml:/ },
  { collection: "movilidadspecs", text: "description", key: "listingId", published: [["movilidadlistings", "listingId"]], only: /^ml:/ },
];

const CHUNK = 2_000;
const at = (row: Row, path: string): unknown => path.split(".").reduce<any>((value, part) => value?.[part], row);

/** Marketplace adverts are left out: their text, photos and state are read together from `fbitemphotos`. */
export const wantsStoredText = (key: unknown): key is string => typeof key === "string" && !/^fb[-:]/.test(key);

/**
 * The adverts that may show their text, and the ones that no longer may: withdrawn by their owner
 * (`closed.state: "removed"`) and not published again. Pure.
 */
export function textKeys(rows: readonly Row[], key: string, only?: RegExp): { shown: Set<string>; withdrawn: string[] } {
  const shown = new Set<string>();
  const withdrawn = new Set<string>();
  for (const row of rows) {
    const id = row[key];
    if (!wantsStoredText(id) || (only && !only.test(id))) continue;
    if (row.closed?.state === "removed") withdrawn.add(id);
    else shown.add(id);
  }
  return { shown, withdrawn: [...withdrawn].filter((id) => !shown.has(id)) };
}

/** Copies what is new or changed; a source that does not answer is named and keeps what it had. */
export async function syncStoredDescriptions(now = new Date()): Promise<{ read: number; written: number; failed: string[] }> {
  const failed: string[] = [];
  let read = 0;
  let written = 0;
  const db = appConnection();
  for (const source of DESCRIPTION_SOURCES) {
    try {
      const published: Row[] = [];
      for (const [name, key] of source.published) {
        const cursor = db.collection(name).find({}, { projection: { _id: 0, [key]: 1, "closed.state": 1 }, batchSize: 5_000, maxTimeMS: 30_000 });
        for await (const row of cursor) published.push({ key: row[key], closed: row.closed });
      }
      const { shown, withdrawn } = textKeys(published, "key", source.only);
      await forgetAdvertDescriptions(withdrawn.map(advertDescriptionId));
      const all = [...shown];
      for (let from = 0; from < all.length; from += CHUNK) {
        const rows = await db.collection(source.collection)
          .find({ [source.key]: { $in: all.slice(from, from + CHUNK) } }, { projection: { _id: 0, [source.key]: 1, [source.text]: 1 }, maxTimeMS: 30_000 })
          .toArray();
        const adverts = rows.flatMap((row): AdvertDescription[] => {
          const raw = at(row, source.text);
          return typeof raw === "string" && raw.trim() ? [{ id: advertDescriptionId(String(row[source.key])), raw }] : [];
        });
        read += adverts.length;
        written += await saveAdvertDescriptions(adverts, now);
      }
    } catch (error) {
      console.error(`[descripciones] ${source.collection}:`, error instanceof Error ? error.message : error);
      failed.push(source.collection);
    }
  }
  return { read, written, failed };
}
