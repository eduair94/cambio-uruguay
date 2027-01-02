// `advertdescriptions` (APP DB, public): what the seller wrote in their advert, one document per advert,
// for the pages and quick views whose catalogue row does not carry it (docs/app/DESCRIPCIONES.md). Facebook
// adverts have theirs in `fbitemphotos`, and homes and land in their own row.
//
// The text is the seller's, untouched, minus phones, e-mails and links (`rentalDescription`). Whoever
// saves a text here has already saved its phone: this is the copy that forgets the number.
import { createHash } from "node:crypto";
import { appConnection } from "../appdb";
import { rentalDescription } from "../rentals/details";
import type { RetailListing } from "../retail/types";

export const ADVERT_DESCRIPTION_COLLECTION = "advertdescriptions";
/** A text leaves this many days after the last time its advert was published: no run ever prunes. */
export const ADVERT_DESCRIPTION_KEEP_DAYS = 30;
/** `seenAt` moves at most this often: a run that finds everything as it was writes almost nothing. */
const SEEN_EVERY_MS = 3 * 86_400_000;
const CHUNK = 2_000;

export interface AdvertDescription {
  /** `ml:MLU1`, `fb:1`, `store:tyt:9`, or the key of a catalogue with its own portals (`julio-12`). */
  id: string;
  /** As the portal served it, HTML included. */
  raw: string;
}

/** One advert, one id: the car, motorbike and computer catalogues write `ml-MLU1` what the others write `ml:MLU1`. */
export const advertDescriptionId = (key: string): string => key.replace(/^(ml|fb)-(?=(?:MLU)?\d)/, "$1:");

/** Raise it when `rentalDescription` or `withoutPhones` changes: every stored text is cleaned again once. */
const CLEANER_VERSION = 2;
/** Of the raw text, so a run that finds it as it was does not clean it to know (~2 ms each, 40,000 texts an hour). */
export const descriptionHash = (raw: string): string =>
  createHash("sha1").update(`${CLEANER_VERSION}|${raw}`).digest("base64").slice(0, 12);

export interface StoredMark {
  hash: string;
  seenAt: Date;
}

/**
 * What to write for one advert, or null when it is already there and was seen these days. Pure. A text that
 * was only contacts is kept empty: the page shows nothing, and the next run does not clean it again.
 */
export function descriptionUpdate(advert: AdvertDescription, known: StoredMark | undefined, now: Date): Record<string, unknown> | null {
  const hash = descriptionHash(advert.raw);
  if (known?.hash !== hash) return { id: advert.id, text: rentalDescription(advert.raw), hash, seenAt: now };
  return now.getTime() - known.seenAt.getTime() > SEEN_EVERY_MS ? { seenAt: now } : null;
}

const collection = () => appConnection().collection(ADVERT_DESCRIPTION_COLLECTION);

export async function ensureAdvertDescriptionIndexes(): Promise<void> {
  await appConnection().asPromise();
  await collection().createIndex({ id: 1 }, { unique: true, name: "id_1" });
  await collection().createIndex({ seenAt: 1 }, { expireAfterSeconds: ADVERT_DESCRIPTION_KEEP_DAYS * 86_400, name: "seenAt_ttl" });
}

/** Saves what changed and returns how many documents were written. */
export async function saveAdvertDescriptions(adverts: readonly AdvertDescription[], now = new Date()): Promise<number> {
  if (!adverts.length) return 0;
  await ensureAdvertDescriptionIndexes();
  let written = 0;
  for (let at = 0; at < adverts.length; at += CHUNK) {
    const batch = adverts.slice(at, at + CHUNK);
    const known = new Map<string, StoredMark>(
      (await collection()
        .find({ id: { $in: batch.map(({ id }) => id) } }, { projection: { _id: 0, id: 1, hash: 1, seenAt: 1 }, maxTimeMS: 30_000 })
        .toArray()).map((row) => [String(row.id), { hash: String(row.hash), seenAt: row.seenAt as Date }])
    );
    const ops = batch.flatMap((advert) => {
      const set = descriptionUpdate(advert, known.get(advert.id), now);
      return set ? [{ updateOne: { filter: { id: advert.id }, update: { $set: set }, upsert: true } }] : [];
    });
    if (ops.length) await collection().bulkWrite(ops, { ordered: false });
    written += ops.length;
  }
  return written;
}

/** Forgets the texts of adverts their owner withdrew. Returns how many there were. */
export async function forgetAdvertDescriptions(ids: readonly string[]): Promise<number> {
  return ids.length ? (await collection().deleteMany({ id: { $in: [...ids] } }, { maxTimeMS: 30_000 })).deletedCount : 0;
}

/** The texts a store harvest brought. Never throws: a directory does not depend on its descriptions. */
export async function recordStoreDescriptions(listings: readonly RetailListing[], tag: string): Promise<void> {
  try {
    const saved = await saveAdvertDescriptions(
      listings.flatMap(({ source, listingId, description }) => (source === "store" && description ? [{ id: listingId, raw: description }] : []))
    );
    if (saved) console.log(`[${tag}] descripciones de tiendas guardadas: ${saved}`);
  } catch (error) {
    console.error(`[${tag}] no se pudieron guardar las descripciones de las tiendas`, error);
  }
}
