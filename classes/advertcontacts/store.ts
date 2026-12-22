// `advertcontacts` (APP DB, private): one document per advert whose seller wrote a phone in it.
// Never sent with a page or a list; only the lead desk reads it, masked by the API unless paid.
// See docs/app/PRODUCT_LEADS.md.
import { appConnection } from "../appdb";
import { carContactHash } from "../autos/contacts/optout";
import { loadContactOptOuts } from "../autos/store";
import { ADVERT_DIRECTORIES, rowIds, type AdvertListing, type AdvertVertical } from "./directories";
import { ADVERT_PHONES_MAX, type AdvertContact } from "./extract";

export const ADVERT_CONTACT_COLLECTION = "advertcontacts";
/** Days a contact is kept after its advert was last seen (the same as the homes desk). */
export const ADVERT_CONTACT_KEEP_DAYS = 30;

const CHUNK = 1_000;
const contacts = () => appConnection().collection(ADVERT_CONTACT_COLLECTION);

/** The native collection does not queue: without an open connection `find(...)` throws. */
async function ready(): Promise<void> {
  const connection = appConnection() as { readyState?: number; asPromise?: () => Promise<unknown> };
  if (connection.readyState !== 1 && typeof connection.asPromise === "function") await connection.asPromise();
}

export async function ensureAdvertContactIndexes(): Promise<void> {
  await ready();
  await contacts().createIndex({ advertId: 1 }, { unique: true, name: "advertId_1" });
  await contacts().createIndex({ vertical: 1, observedAt: -1 }, { name: "vertical_1_observedAt_-1" });
  await contacts().createIndex({ phone: 1 }, { name: "phone_1" });
}

type Stored = Pick<AdvertContact, "phones" | "observedAt">;

/**
 * What to store after a read, or null when it says nothing new (no other number, not a later day):
 * a run that finds what is already stored writes nothing. Numbers only add up, the latest read's
 * first: the readers see different texts of one advert (a card has the title, the item page also the
 * description), and the poorer one must not erase what the other found.
 */
export function mergedContact(stored: Partial<Stored> | undefined, contact: AdvertContact): AdvertContact | null {
  const known = stored?.phones ?? [];
  const before = String(stored?.observedAt ?? "");
  if (!known.length) return contact;
  const later = contact.observedAt.slice(0, 10) > before.slice(0, 10);
  if (!later && contact.phones.every((phone) => known.includes(phone))) return null;
  const phones = [...new Set(later ? [...contact.phones, ...known] : [...known, ...contact.phones])].slice(0, ADVERT_PHONES_MAX);
  return { ...contact, phone: phones[0]!, phones, observedAt: later ? contact.observedAt : before };
}

/** The contact without the numbers whose owner asked to be left out; null when none is left. */
export function withoutOptOuts(contact: AdvertContact, optOuts: ReadonlySet<string>): AdvertContact | null {
  const phones = contact.phones.filter((phone) => !optOuts.has(carContactHash(phone)));
  return phones.length ? { ...contact, phone: phones[0]!, phones } : null;
}

/** Saves the differences and returns how many adverts were written. */
export async function saveAdvertContacts(found: readonly AdvertContact[]): Promise<number> {
  if (!found.length) return 0;
  await ready();
  const optOuts = await loadContactOptOuts();
  const byId = new Map<string, AdvertContact>();
  for (const contact of found) {
    const allowed = withoutOptOuts(contact, optOuts);
    if (allowed) byId.set(allowed.advertId, allowed);
  }
  const all = [...byId.values()];
  let written = 0;
  for (let at = 0; at < all.length; at += CHUNK) {
    const batch = all.slice(at, at + CHUNK);
    const stored = new Map(
      (await contacts()
        .find({ advertId: { $in: batch.map((contact) => contact.advertId) } }, { projection: { _id: 0, advertId: 1, phones: 1, observedAt: 1 } })
        .toArray()).map((row) => [String(row.advertId), row as unknown as Stored])
    );
    const changed = batch
      .map((contact) => mergedContact(stored.get(contact.advertId), contact))
      .filter((contact): contact is AdvertContact => contact !== null);
    if (!changed.length) continue;
    const updatedAt = new Date().toISOString();
    await contacts().bulkWrite(
      changed.map((contact) => ({
        updateOne: {
          filter: { advertId: contact.advertId },
          update: { $set: { ...contact, updatedAt }, $unset: { pending: "" } },
          upsert: true,
        },
      })),
      { ordered: false }
    );
    written += changed.length;
  }
  return written;
}

/**
 * Marketplace adverts known to carry a phone we do not have (a title cleaned before this collection
 * existed). The photo job reads their page and {@link saveAdvertContacts} settles them.
 */
export async function loadPendingFacebookItems(): Promise<string[]> {
  await ready();
  const rows = await contacts()
    .find({ pending: true, advertId: /^fb:/ }, { projection: { _id: 0, advertId: 1 } })
    .sort({ observedAt: -1 })
    .toArray();
  return rows.map((row) => String(row.advertId).slice(3));
}

/** The page was read: whatever it said, there is nothing left to wait for. */
export async function dropPendingFacebookItem(id: string): Promise<void> {
  await ready();
  await contacts().deleteOne({ advertId: `fb:${id}`, pending: true });
}

const sameListing = (a: unknown, b: AdvertListing): boolean => JSON.stringify(a ?? null) === JSON.stringify(b);

/**
 * Copies onto each contact what its directory says about the advert today. A contact whose advert
 * left every directory keeps what was last known: the seller is still a lead until it expires.
 */
export async function refreshAdvertListings(): Promise<{ contacts: number; matched: number; written: number }> {
  await ready();
  const docs = await contacts()
    .find({}, { projection: { _id: 0, advertId: 1, vertical: 1, listing: 1 } })
    .toArray();
  const facts = new Map<string, { vertical: AdvertVertical; listing: AdvertListing }>();
  for (const directory of ADVERT_DIRECTORIES) {
    const wanted = new Map<string, string>();
    for (const doc of docs) {
      const advertId = String(doc.advertId);
      const id = facts.has(advertId) ? null : directory.idOf(advertId);
      if (id) wanted.set(id, advertId);
    }
    const ids = [...wanted.keys()];
    for (let at = 0; at < ids.length; at += CHUNK) {
      const rows = await appConnection()
        .collection(directory.collection)
        .find({ [directory.idField]: { $in: ids.slice(at, at + CHUNK) } }, { projection: directory.projection, maxTimeMS: 30_000 })
        .toArray();
      for (const row of rows) {
        for (const id of rowIds(directory, row)) {
          const advertId = wanted.get(id);
          if (advertId) facts.set(advertId, { vertical: directory.vertical, listing: directory.facts(row, id) });
        }
      }
    }
  }
  const ops = docs.flatMap((doc) => {
    const found = facts.get(String(doc.advertId));
    if (!found || (doc.vertical === found.vertical && sameListing(doc.listing, found.listing))) return [];
    return [{ updateOne: { filter: { advertId: doc.advertId }, update: { $set: found } } }];
  });
  if (ops.length) await contacts().bulkWrite(ops, { ordered: false });
  return { contacts: docs.length, matched: facts.size, written: ops.length };
}

/** Expired adverts, and every document that still holds a number whose owner opted out. */
export async function pruneAdvertContacts(now = new Date()): Promise<{ expired: number; optedOut: number }> {
  await ready();
  const cutoff = new Date(now.getTime() - ADVERT_CONTACT_KEEP_DAYS * 86_400_000).toISOString();
  const expired = await contacts().deleteMany({
    observedAt: { $lt: cutoff },
    $or: [{ "listing.lastSeen": { $lt: cutoff.slice(0, 10) } }, { "listing.lastSeen": null }],
  });
  const optOuts = await loadContactOptOuts();
  let optedOut = 0;
  if (optOuts.size) {
    const phones = (await contacts().distinct("phones")).map(String).filter((phone) => optOuts.has(carContactHash(phone)));
    if (phones.length) optedOut = (await contacts().deleteMany({ phones: { $in: phones } })).deletedCount ?? 0;
  }
  return { expired: expired.deletedCount ?? 0, optedOut };
}
