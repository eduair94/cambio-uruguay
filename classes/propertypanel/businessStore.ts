// Reads what proves which business an agency is, asks Google and keeps the answer. APP DB, private.
import { appConnection } from "../appdb";
import { phoneHash } from "../negocios/whatsapp";
import { PROPERTY_CONTACT_COLLECTION } from "../propertycontacts/store";
import { SALE_CATALOG_COLLECTION } from "../propertysales/store";
import { businessQueries, linkBusiness, type AgencyBusiness, type AgencyProfile, type GooglePlace } from "./business";
import type { PlacesReader } from "./google";

export const PANEL_BUSINESSES = "propertypanelbusinesses";
/** Questions at the same time: the proxy answers in about 200 ms. */
const AT_ONCE = 8;

/** What is kept of each agency, linked or not. */
export interface StoredBusiness {
  /** Any of its names on the portals finds it, also after its `agencyId` changes. */
  nodes: string[];
  agencyId: string;
  status: "linked" | "ambiguous" | "none";
  business: AgencyBusiness | null;
  /** Last time Google answered about it. */
  checkedAt: string;
}

/** Phones and websites the portals show beside each advert. They prove a business; they are not copied anywhere. */
export async function loadAgencyContacts(): Promise<{ listingId: string; phone?: string | null; site?: string | null }[]> {
  const db = appConnection().db!, options = { maxTimeMS: 90_000, batchSize: 5_000 };
  const channels = { "publicContact.channels.0": { $exists: true } };
  const [contacts, homes, sales] = await Promise.all([
    db.collection(PROPERTY_CONTACT_COLLECTION).find({}, { ...options, projection: { _id: 0, listingId: 1, phone: 1 } }).toArray(),
    db.collection("rentallistings").find({ "offers.publicContact.channels.0": { $exists: true } }, { ...options, projection: { _id: 0, "offers.listingId": 1, "offers.publicContact.channels.kind": 1, "offers.publicContact.channels.value": 1 } }).toArray(),
    db.collection(SALE_CATALOG_COLLECTION).find(channels, { ...options, projection: { _id: 0, listingId: 1, "publicContact.channels.kind": 1, "publicContact.channels.value": 1 } }).toArray(),
  ]);
  const shown = (listingId: unknown, contact: any) => (contact?.channels ?? []).flatMap(({ kind, value }: any) => {
    if (kind === "phone" || kind === "whatsapp") return [{ listingId: String(listingId), phone: value }];
    return kind === "email" || kind === "website" ? [{ listingId: String(listingId), site: value }] : [];
  });
  return [
    ...contacts.map(row => ({ listingId: String(row.listingId), phone: row.phone })),
    ...homes.flatMap(home => (home.offers ?? []).flatMap((offer: any) => shown(offer.listingId, offer.publicContact))),
    ...sales.flatMap(row => shown(row.listingId, row.publicContact)),
  ];
}

/** Google's data on a business is not kept longer than this without reading it again. */
const KEEP_DAYS = 30;
const businesses = () => appConnection().db!.collection<StoredBusiness>(PANEL_BUSINESSES);

export async function loadBusinesses(): Promise<StoredBusiness[]> {
  return businesses().find({}, { projection: { _id: 0 }, sort: { checkedAt: 1 }, maxTimeMS: 60_000 }).toArray() as unknown as Promise<StoredBusiness[]>;
}

/** PURE. The business of each name, from the latest answer about it. */
export const placesByNode = (stored: readonly StoredBusiness[]): Map<string, string> =>
  new Map([...stored].sort((a, b) => a.checkedAt.localeCompare(b.checkedAt)).flatMap(({ nodes, business }) => (business ? nodes.map(node => [node, business.main.placeId] as const) : [])));

/** PURE. Why the answers of a run must not replace the last ones. */
export function businessRefusal(asked: number, answered: readonly StoredBusiness[], stored: readonly StoredBusiness[]): string | null {
  const linked = (rows: readonly StoredBusiness[]): number => rows.filter(row => row.status === "linked").length;
  if (answered.length < 0.7 * asked) return `Google answered about ${answered.length} of ${asked} agencies`;
  if (linked(answered) < 0.6 * linked(stored)) return `${linked(answered)} agencies linked against ${linked(stored)}`;
  return null;
}

/** Saves what Google answered, and drops what a joined agency left behind or nobody read for a month. */
export async function saveBusinesses(answered: readonly StoredBusiness[], now: Date): Promise<{ removed: number }> {
  const collection = businesses(), ids = answered.map(row => row.agencyId);
  await Promise.all([collection.createIndex({ agencyId: 1 }, { unique: true }), collection.createIndex({ nodes: 1 })]);
  for (let offset = 0; offset < answered.length; offset += 500) {
    await collection.bulkWrite(answered.slice(offset, offset + 500).map(row => ({ replaceOne: { filter: { agencyId: row.agencyId }, replacement: { ...row }, upsert: true } })), { ordered: false });
  }
  const { deletedCount } = await collection.deleteMany({ agencyId: { $nin: ids }, $or: [
    { nodes: { $in: answered.flatMap(row => row.nodes) } },
    { checkedAt: { $lt: new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString() } },
  ] });
  return { removed: deletedCount };
}

async function eachOf<T>(items: readonly T[], work: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => { while (next < items.length) await work(items[next++]!); }));
}

/**
 * The places Google has for each agency. Absent = Google did not answer about it, so nothing is known.
 * `known`: places it was linked to before, read again even if the search no longer brings them.
 */
export async function readBusinesses(agencies: readonly AgencyProfile[], google: PlacesReader, known: ReadonlyMap<string, readonly string[]>): Promise<Map<string, GooglePlace[]>> {
  const details = new Map<string, Promise<GooglePlace | "gone" | null>>(), found = new Map<string, GooglePlace[]>();
  await eachOf(agencies, async agency => {
    const answers: (string[] | null)[] = [];
    for (const query of businessQueries(agency)) answers.push(await google.search(query));
    const ids = new Set([...(known.get(agency.id) ?? []), ...answers.flatMap(answer => answer?.slice(0, 6) ?? [])]);
    const places = await Promise.all([...ids].map(id => {
      if (!details.has(id)) details.set(id, google.details(id));
      return details.get(id)!;
    }));
    if (answers.includes(null) || places.includes(null)) return;
    found.set(agency.id, places.flatMap(place => (place === null || place === "gone" ? [] : [place])));
  });
  return found;
}

/** PURE. What to keep of each agency Google answered about. `optedOut`: hashes of the phones nobody may show. */
export function judgeBusinesses(agencies: readonly AgencyProfile[], nodesOf: ReadonlyMap<string, readonly string[]>, found: ReadonlyMap<string, GooglePlace[]>, optedOut: ReadonlySet<string>, now: string): StoredBusiness[] {
  const shown = (place: GooglePlace): GooglePlace => (place.phone && optedOut.has(phoneHash(place.phone)) ? { ...place, phone: null } : place);
  return agencies.flatMap(agency => {
    const places = found.get(agency.id);
    if (!places) return [];
    const link = linkBusiness(agency, places), linked = link && link !== "ambiguous" ? { ...link, main: shown(link.main), offices: link.offices.map(shown) } : null;
    return [{ nodes: [...(nodesOf.get(agency.id) ?? [])], agencyId: agency.id, status: linked ? "linked" as const : link === "ambiguous" ? "ambiguous" as const : "none" as const, business: linked, checkedAt: now }];
  });
}
