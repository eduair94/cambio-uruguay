// Reads the closed adverts of every directory from the APP DB. Nothing here opens a portal: each
// harvest already left its rows, and `fbitemphotos` already says which Facebook items are not on offer.
import { appConnection } from "../appdb";
import { isRelisting } from "../autos/saleSpeed";
import { facebookItemIdOfRow } from "../fbphotos/sources";
import { UNAVAILABLE_FACEBOOK_STATES } from "../fbphotos/state";
import { SALE_CATALOG_FRESH_DAYS } from "../propertysales/project";
import { rentalClosed, saleClosed, saleTwinKey, facebookClosed, vehicleClosed, windowStart, type ClosedItem, type SaleCurrencyRead } from "./build";
import { checkOf, checkQueue, confirmClosed, readChecks, takeTurns, type CheckResult } from "./confirm";
import { CLOSED_PORTALS, checkId } from "./portals";
import type { ClosedListing, ClosedRubro } from "./types";

type Row = Record<string, any>;
const PHOTOS_BASE = "https://fotos.cambio-uruguay.com/";
const BATCH = 1_000;

const chunks = <T>(rows: readonly T[]): T[][] => Array.from({ length: Math.ceil(rows.length / BATCH) }, (_, index) => rows.slice(index * BATCH, (index + 1) * BATCH));

/** Where each directory keeps its Facebook rows, under which name, and what the card needs of them. */
const VEHICLE = { _id: 0, key: 1, firstSeen: 1, lastSeen: 1, "listing.title": 1, "listing.price": 1, "listing.currency": 1, "listing.year": 1, "listing.km": 1, "listing.department": 1, "listing.neighborhood": 1 };
const ROW = { _id: 0, url: 1, title: 1, price: 1, currency: 1, location: 1, department: 1, firstSeen: 1, lastSeen: 1 };
export const RENTAL_FIELDS = { _id: 0, advertId: 1, propertyKey: 1, source: 1, outcome: 1, title: 1, price: 1, currency: 1, neighborhood: 1, department: 1, bedrooms: 1, area: 1, propertyType: 1, firstSeen: 1, lastSeen: 1 };
const FACEBOOK_SOURCES: ReadonlyArray<{ rubro: ClosedRubro; collection: string; field: string; names: (id: string) => string[]; projection: Row }> = [
  { rubro: "autos", collection: "carlistings", field: "key", names: id => [`fb-${id}`], projection: VEHICLE },
  { rubro: "motos", collection: "motolistings", field: "key", names: id => [`fb-${id}`], projection: VEHICLE },
  { rubro: "computadoras", collection: "computerlistings", field: "slug", names: id => [`fb-${id}`], projection: { ...ROW, sourceId: 1 } },
  { rubro: "cortadoras", collection: "cortacespedlistings", field: "listingId", names: id => [`fb:${id}`], projection: { ...ROW, listingId: 1 } },
  { rubro: "movilidad", collection: "movilidadlistings", field: "listingId", names: id => [`fb:${id}`], projection: { ...ROW, listingId: 1 } },
  { rubro: "repuestos", collection: "carpartlistings", field: "listingId", names: id => [`fb-${id}`], projection: { ...ROW, listingId: 1 } },
  { rubro: "equipar", collection: "equiparlistings", field: "listingId", names: id => [`fb:${id}`], projection: { ...ROW, listingId: 1 } },
];

/**
 * Facebook: the items with a verdict, each with the row of the directory that listed it. `ids` are all of
 * them, also the ones whose directory already pruned the row: what was written of those stays.
 */
export async function readFacebookClosed(now: Date): Promise<{ rows: ClosedListing[]; ids: Set<string> }> {
  const db = appConnection().db!;
  const docs = await db.collection("fbitemphotos")
    .find(
      { state: { $in: [...UNAVAILABLE_FACEBOOK_STATES] }, stateSince: { $gte: windowStart(now) } },
      { projection: { _id: 0, id: 1, state: 1, stateSince: 1, title: 1, photos: { $slice: 1 } }, maxTimeMS: 30_000 },
    )
    .toArray();
  const items = docs.map((doc): ClosedItem => ({
    id: String(doc.id), state: doc.state, since: String(doc.stateSince), title: typeof doc.title === "string" ? doc.title : null,
    image: typeof doc.photos?.[0]?.name === "string" ? PHOTOS_BASE + doc.photos[0].name : null,
  }));
  const rows = new Map<ClosedRubro, Map<string, Row>>();
  await Promise.all([
    ...FACEBOOK_SOURCES.map(async ({ rubro, collection, field, names, projection }) => {
      const found = new Map<string, Row>();
      for (const batch of chunks(items)) {
        const read = await db.collection(collection).find({ [field]: { $in: batch.flatMap(item => names(item.id)) } }, { projection, maxTimeMS: 30_000 }).toArray();
        for (const row of read) {
          const id = facebookItemIdOfRow(row);
          if (id) found.set(id, row);
        }
      }
      rows.set(rubro, found);
    }),
    (async () => {
      const found = new Map<string, Row>();
      for (const batch of chunks(items)) {
        const read = await db.collection("rentaldepartures").find({ advertId: { $in: batch.map(item => `facebook:${item.id}`) } }, { projection: RENTAL_FIELDS, maxTimeMS: 30_000 }).toArray();
        for (const row of read) found.set(String(row.advertId).slice("facebook:".length), row);
      }
      rows.set("alquileres", found);
    })(),
  ]);
  return { rows: facebookClosed(items, rows), ids: new Set(items.map(item => `fb:${item.id}`)) };
}

const VEHICLE_ROWS = { autos: "carlistings", motos: "motolistings" } as const;
async function readVehicles(rubro: keyof typeof VEHICLE_ROWS, now: Date): Promise<ClosedListing[]> {
  const from = windowStart(now);
  const rows = await appConnection().db!.collection(VEHICLE_ROWS[rubro])
    .find(
      { lastSeen: { $gte: windowStart(now, 75) } },
      { projection: { ...VEHICLE, retiredAt: 1, "listing.source": 1, "listing.sellerId": 1, "listing.brandId": 1, "listing.modelId": 1, "listing.picture": 1, "listing.permalink": 1 }, maxTimeMS: 60_000 },
    )
    .toArray();
  const groupOf = (row: Row): string => [row.listing?.sellerId, row.listing?.brandId, row.listing?.modelId, row.listing?.year].join("|");
  const seen = (row: Row) => ({ firstSeen: String(row.firstSeen), km: typeof row.listing?.km === "number" ? row.listing.km : null });
  const groups = new Map<string, Row[]>();
  for (const row of rows) if (row.listing?.sellerId) groups.set(groupOf(row), [...(groups.get(groupOf(row)) ?? []), row]);
  return rows.flatMap(row => {
    if (typeof row.retiredAt !== "string" || row.retiredAt < from) return [];
    const again = row.listing?.sellerId && groups.get(groupOf(row))!.some(other => other !== row && isRelisting(seen(row), seen(other), Date.parse(row.retiredAt)));
    const listing = again ? null : vehicleClosed(rubro, row);
    return listing ? [listing] : [];
  });
}

/**
 * What the next hourly run will tell of one directory, read now by the job that is taking those adverts
 * out of it: with this it can copy and stamp them in the same run (./stamp.ts, `stampCopies`). A read
 * that fails tells nothing, and the copies wait for the hourly run, as the backlog does.
 */
export async function readClosedNow(rubro: "autos" | "motos" | "computadoras" | "alquileres", now: Date): Promise<ClosedListing[]> {
  try {
    const [facebook, vehicles] = await Promise.all([readFacebookClosed(now), rubro === "autos" || rubro === "motos" ? readVehicles(rubro, now) : []]);
    return [...facebook.rows.filter(row => row.rubro === rubro), ...vehicles];
  } catch (error) {
    // Only the class: a driver error can carry the connection string.
    console.error(`[closed-listings] ${rubro}: lo recién cerrado, sin leer:`, String((error as Error)?.name || "Error"));
    return [];
  }
}

/**
 * Rentals whose title says they are taken, and the ones gone from a portal that answers about a single
 * advert (./portals.ts), told once it does. The others' absences stay out: classes/rentals/departures.ts
 * calls them assumed, and nothing proves them.
 */
const readRentals = (now: Date): Promise<Row[]> =>
  appConnection().db!.collection("rentaldepartures")
    .find(
      { lastSeen: { $gte: windowStart(now).slice(0, 10) }, $or: [{ outcome: "marked_rented" }, { outcome: "assumed_rented", source: { $in: CLOSED_PORTALS.map(portal => portal.key) } }] },
      { projection: RENTAL_FIELDS, maxTimeMS: 30_000 },
    )
    .toArray();

interface Seen {
  id: string;
  lastSeen: string;
}

/**
 * Homes for sale the directory dropped, less the ones their publisher put up again. `retiredAt` is one
 * more to ask about, not a proof: the harvest also sets it when a live advert hides its price (14 of 16
 * were still published on 2026-12-25).
 */
async function readUnseenSales(now: Date): Promise<Seen[]> {
  const gone = windowStart(now, SALE_CATALOG_FRESH_DAYS);
  const rows = await appConnection().db!.collection("propertysalelistings")
    .find(
      { lastSeen: { $gte: windowStart(now) } },
      { projection: { _id: 0, id: 1, lastSeen: 1, retiredAt: 1, "listing.source": 1, "listing.sellerName": 1, "listing.title": 1, "listing.bedrooms": 1, "listing.neighborhood": 1 }, maxTimeMS: 60_000 },
    )
    .toArray();
  const latest = new Map<string, string>();
  for (const row of rows) {
    const key = saleTwinKey(row.listing ?? {});
    if (!row.retiredAt && String(row.lastSeen) > (latest.get(key) ?? "")) latest.set(key, String(row.lastSeen));
  }
  return rows.flatMap(row => {
    const lastSeen = String(row.lastSeen);
    if (!row.retiredAt && lastSeen >= gone) return [];
    return (latest.get(saleTwinKey(row.listing ?? {})) ?? "") > lastSeen ? [] : [{ id: String(row.id), lastSeen }];
  });
}

/** A few rentals each portal that needs a control published in the last two days (`needsControl`). */
async function readLive(now: Date): Promise<string[]> {
  const from = windowStart(now, 2).slice(0, 10);
  const lists = await Promise.all(CLOSED_PORTALS.filter(portal => portal.needsControl).map(async ({ key }) => {
    const seen = { source: key, lastSeen: { $gte: from } };
    const rows = await appConnection().db!.collection("rentallistings")
      .find({ lastSeen: { $gte: from }, offers: { $elemMatch: seen } }, { projection: { _id: 0, offers: { $elemMatch: seen } }, maxTimeMS: 30_000 })
      .sort({ lastSeen: -1 })
      .limit(3)
      .toArray();
    return rows.flatMap(row => checkId(String(row.offers?.[0]?.listingId)) ?? []);
  }));
  return lists.flat();
}

async function readSaleRows(ids: readonly string[], usdUyu: number, readCurrency: SaleCurrencyRead): Promise<ClosedListing[]> {
  const listings: ClosedListing[] = [];
  for (const batch of chunks(ids)) {
    const rows = await appConnection().db!.collection("propertysalelistings").find({ id: { $in: batch } }, { projection: { _id: 0, id: 1, firstSeen: 1, lastSeen: 1, listing: 1 }, maxTimeMS: 60_000 }).toArray();
    listings.push(...rows.flatMap(row => saleClosed(row, usdUyu, readCurrency) ?? []));
  }
  return listings;
}

/** A rental told as closed, and the property of the directory that held it. */
export interface ClosedRental {
  advertId: string;
  propertyKey: string;
}

/**
 * The portals' half. With `confirm` the adverts we stopped seeing are put to their portals first; only
 * the ones a portal says are down are published.
 */
export async function readPortalClosed(now: Date, confirm: boolean, usdUyu: number, readCurrency: SaleCurrencyRead): Promise<{ rows: ClosedListing[]; rentals: ClosedRental[]; checked: Record<string, CheckResult>; pending: number }> {
  const [autos, motos, rentals, sales, checks] = await Promise.all([
    readVehicles("autos", now), readVehicles("motos", now), readRentals(now), readUnseenSales(now), readChecks(),
  ]);
  const due = (rows: readonly Seen[]): string[] => checkQueue(rows.flatMap(({ id, lastSeen }) => (checkId(id) ? [{ id: checkId(id)!, lastSeen }] : [])), checks, now);
  const gone = rentals.filter(row => row.outcome === "assumed_rented").map(row => ({ id: String(row.advertId), lastSeen: String(row.lastSeen) }));
  const queue = takeTurns(due(sales), due(gone));
  const checked = confirm ? await confirmClosed(queue, checks, await readLive(now)) : {};
  const down = (id: string, lastSeen: string): boolean => checkOf(checks, checkId(id) ?? "", lastSeen)?.answer === "down";
  const told = rentals.flatMap(row => {
    const listing = rentalClosed(row, down(String(row.advertId), String(row.lastSeen)));
    return listing ? [{ listing, advertId: String(row.advertId), propertyKey: String(row.propertyKey ?? "") }] : [];
  });
  const rows = [
    ...autos, ...motos,
    ...told.map(rental => rental.listing),
    ...await readSaleRows(sales.filter(row => down(row.id, row.lastSeen)).map(row => row.id), usdUyu, readCurrency),
  ];
  const answered = Object.values(checked).reduce((sum, result) => sum + result.asked - result.refused, 0);
  return { rows, rentals: told.map(({ advertId, propertyKey }) => ({ advertId, propertyKey })), checked, pending: queue.length - answered };
}
