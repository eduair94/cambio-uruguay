// Adverts whose raw text other jobs already keep: the hourly pass of sync_advert_contacts.ts reads
// them here instead of hooking into each reader. Measured 2026-12-22: 60.000 documents in ~2 s.
import { appConnection } from "../appdb";
import { withoutPhones } from "../phoneText";
import { plainDigits } from "../plainDigits";
import { rentalDescription } from "../rentals/details";
import { ADVERT_PHONES_MAX, contactOf, facebookAdvertUrl, type AdvertContact, type AdvertText } from "./extract";

type Row = Record<string, any>;

interface StoredText {
  collection: string;
  filter: Record<string, unknown>;
  projection: Record<string, 0 | 1>;
  read(row: Row): AdvertText | null;
}

const text = (value: unknown): string | null => (typeof value === "string" && value ? value : null);
const facebook = (id: unknown, texts: AdvertText["texts"], observedAt: unknown): AdvertText | null => {
  if (!/^\d{6,20}$/.test(String(id ?? ""))) return null;
  const advertId = `fb:${id}`;
  return { advertId, source: "facebook", url: facebookAdvertUrl(advertId), texts, observedAt: String(observedAt ?? "") };
};
const mercadolibre = (key: unknown, url: unknown, texts: AdvertText["texts"], observedAt: unknown): AdvertText | null => {
  const id = /^ml[-:](MLU\d+)$/.exec(String(key ?? ""))?.[1];
  return id && text(url) ? { advertId: `ml:${id}`, source: "mercadolibre", url: String(url), texts, observedAt: String(observedAt ?? "") } : null;
};

export const STORED_TEXTS: readonly StoredText[] = [
  {
    collection: "fbitemphotos",
    filter: { found: true },
    projection: { _id: 0, id: 1, title: 1, description: 1, readAt: 1 },
    read: (row) => facebook(row.id, [text(row.title), text(row.description)], row.readAt),
  },
  {
    collection: "computerlistings",
    filter: {},
    projection: { _id: 0, slug: 1, sourceId: 1, source: 1, url: 1, title: 1, lastSeen: 1 },
    read: (row) =>
      row.source === "facebook"
        ? facebook(row.sourceId, [text(row.title)], row.lastSeen)
        : mercadolibre(row.slug, row.url, [text(row.title)], row.lastSeen),
  },
  {
    collection: "computerfbdetails",
    filter: { found: true },
    projection: { _id: 0, id: 1, description: 1, readAt: 1 },
    read: (row) => facebook(row.id, [text(row.description)], row.readAt),
  },
  {
    collection: "motolistings",
    filter: { retiredAt: null },
    projection: { _id: 0, key: 1, lastSeen: 1, "listing.title": 1, "listing.permalink": 1, "detail.description": 1 },
    read: (row) => mercadolibre(row.key, row.listing?.permalink, [text(row.listing?.title), text(row.detail?.description)], row.lastSeen),
  },
  ...["equiparspecs", "movilidadspecs"].map((collection): StoredText => ({
    collection,
    filter: { description: { $type: "string" } },
    projection: { _id: 0, listingId: 1, url: 1, description: 1, readAt: 1 },
    read: (row) => mercadolibre(row.listingId, row.url, [text(row.description)], row.readAt),
  })),
];

/** One contact per advert: the numbers of every text we hold of it, and its most recent read. */
export function mergeContacts(found: readonly AdvertContact[]): AdvertContact[] {
  const out = new Map<string, AdvertContact>();
  for (const contact of found) {
    const known = out.get(contact.advertId);
    if (!known) {
      out.set(contact.advertId, contact);
      continue;
    }
    const phones = [...new Set([...known.phones, ...contact.phones])].slice(0, ADVERT_PHONES_MAX);
    out.set(contact.advertId, {
      ...known,
      phones,
      observedAt: contact.observedAt > known.observedAt ? contact.observedAt : known.observedAt,
    });
  }
  return [...out.values()];
}

/** The contacts of every stored text; a collection that does not answer is named and skipped. */
export async function readStoredContacts(now = new Date()): Promise<{ contacts: AdvertContact[]; read: number; failed: string[] }> {
  const failed: string[] = [];
  const found: AdvertContact[] = [];
  let read = 0;
  for (const source of STORED_TEXTS) {
    try {
      const cursor = appConnection().collection(source.collection)
        .find(source.filter, { projection: source.projection, batchSize: 2_000, maxTimeMS: 60_000 });
      for await (const row of cursor) {
        read++;
        const advert = source.read(row as Row);
        const contact = advert && contactOf(advert, now);
        if (contact) found.push(contact);
      }
    } catch {
      failed.push(source.collection);
    }
  }
  return { contacts: mergeContacts(found), read, failed };
}

/** What a stored description should say, or null when it is already clean. */
export function cleanedDescription(description: unknown): string | null {
  if (typeof description !== "string") return null;
  const plain = plainDigits(description);
  if (withoutPhones(plain) === plain) return null;
  const clean = rentalDescription(description);
  return clean === description ? null : clean;
}

/**
 * Descriptions the photo job stored before the cleaner learned a way of writing a number («𝟬𝟵𝟵…»):
 * the quick view shows them, and the page is read again only once a month. Runs after the contacts
 * are saved, and only then: this is the write that forgets the number.
 */
export async function repairStoredDescriptions(): Promise<number> {
  const photos = appConnection().collection("fbitemphotos");
  const ops: any[] = [];
  const cursor = photos.find({ found: true, description: { $type: "string" } }, { projection: { _id: 0, id: 1, description: 1 }, batchSize: 2_000, maxTimeMS: 60_000 });
  for await (const row of cursor) {
    const clean = cleanedDescription(row.description);
    if (clean === null) continue;
    ops.push({ updateOne: { filter: { id: row.id, description: row.description }, update: { $set: { description: clean || null } } } });
  }
  if (ops.length) await photos.bulkWrite(ops, { ordered: false });
  return ops.length;
}
