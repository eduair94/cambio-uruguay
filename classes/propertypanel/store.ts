// Reads what the owners' panel is built from and saves its rows. APP DB, private collections.
import { appConnection } from "../appdb";
import { MARKET_LOG_COLLECTION } from "../marketseries/store";
import { RENTAL_OPPORTUNITY_SELECT, rentalOpportunityListings } from "../propertyopportunities/rentalAdapter";
import type { OpportunityListing } from "../propertyopportunities/types";
import { SALE_CATALOG_COLLECTION } from "../propertysales/store";
import type { PublicSaleListing } from "../propertysales/types";
import { OBSERVATION_POLICY } from "../propertyyield/observations";
import { RENTAL_DEPARTURE_DAYS } from "../rentals/departures";
import type { PanelListing } from "./rows";
import { dayOf, publishedDay } from "./spells";
import type { PanelMeta, PanelResult } from "./types";

export const PANEL_ROWS = "propertypanelrows";
export const PANEL_AGENCIES = "propertypanelagencies";
export const PANEL_METAS = "propertypanelmetas";
/** The adverts the estimator compares a home with, and what it learned from all of them (`key: "estimator"`). */
export const PANEL_HOMES = "propertypanelhomes";

const DAY = 86_400_000;
const HOMES = ["apartamento", "casa"];
const BATCH = 1_000;
const isoDay = (day: number): string | null => (Number.isFinite(day) ? new Date(day * DAY).toISOString().slice(0, 10) : null);
const money = (amount: unknown, currency: unknown): PanelListing["price"] | null =>
  (typeof amount === "number" && amount > 0 && (currency === "USD" || currency === "UYU") ? { amount, currency } : null);

/** PURE. How many times the price of an advert moved, in its own currency. */
export function priceChanges(points: readonly { p: number; c: string }[] | undefined): number {
  return (points ?? []).reduce((count, point, i) => count + (i > 0 && points![i - 1]!.c === point.c && points![i - 1]!.p !== point.p ? 1 : 0), 0);
}

/** PURE. The offers of a rental, one advert each; `live` while we have seen them in the last ten days. */
export function rentAdverts(home: any, changes: ReadonlyMap<string, number>, today: number): PanelListing[] {
  return (home.offers ?? []).flatMap((offer: any): PanelListing[] => {
    const own = offer.identity ?? home, price = money(offer.price, offer.currency);
    if (!price || !HOMES.includes(own.propertyType)) return [];
    const listingId = String(offer.listingId);
    return [{
      id: `rent:${offer.source}:${listingId.replace(new RegExp(`^${offer.source}:`), "")}`, operation: "rent", source: offer.source, listingId, page: home.key, url: offer.url,
      title: offer.title ?? "", sellerName: offer.sellerName ?? "", agencyKey: offer.agency?.key ?? null,
      owner: offer.sellerType === "particular" || offer.ownerDirect?.declared === true,
      department: own.department ?? "", neighborhood: own.neighborhood ?? "", propertyType: own.propertyType, bedrooms: own.bedrooms ?? null,
      areaM2: offer.details?.builtArea || offer.details?.totalArea || own.area || null, price,
      since: isoDay(publishedDay(offer.firstSeen, offer.publishedAt)), changes: changes.get(`alquiler:${listingId}`) ?? 0,
      live: today - dayOf(offer.lastSeen) <= RENTAL_DEPARTURE_DAYS,
    }];
  });
}

export function saleAdvert(row: PublicSaleListing, changes: ReadonlyMap<string, number>): PanelListing {
  return {
    id: row.id, operation: "sale", source: row.source, listingId: row.listingId, page: row.key, url: row.url, title: row.title, sellerName: row.sellerName,
    agencyKey: row.agency?.key ?? null, owner: row.sellerType === "particular" || row.ownerDirect?.declared === true,
    department: row.department, neighborhood: row.neighborhood, propertyType: row.propertyType, bedrooms: row.bedrooms,
    areaM2: row.areas.built ?? row.areas.total ?? row.areas.reported ?? null, price: row.price,
    since: isoDay(publishedDay(row.firstSeen, row.publishedAt)), changes: changes.get(`venta:${row.key}`) ?? 0,
    live: true,
  };
}

export async function loadPanelMarket(now: Date): Promise<{ adverts: PanelListing[]; rentals: OpportunityListing[]; sales: PublicSaleListing[] }> {
  const db = appConnection().db!, options = { maxTimeMS: 90_000, batchSize: 2_000 };
  const today = dayOf(now.toISOString()), since = isoDay(today - OBSERVATION_POLICY.rentFreshDays)!;
  const [homes, sales, logs] = await Promise.all([
    db.collection("rentallistings").find({ propertyType: { $in: HOMES }, lastSeen: { $gte: since } }, {
      ...options, projection: {
        ...RENTAL_OPPORTUNITY_SELECT, department: 1, neighborhood: 1, propertyType: 1, bedrooms: 1, area: 1,
        "offers.firstSeen": 1, "offers.sellerType": 1, "offers.ownerDirect.declared": 1, "offers.agency.key": 1,
      },
    }).toArray(),
    db.collection(SALE_CATALOG_COLLECTION).find({}, { ...options, projection: { _id: 0, images: 0, image: 0, amenities: 0, rentability: 0, publicContact: 0 } }).toArray(),
    db.collection(MARKET_LOG_COLLECTION).find({ vertical: { $in: ["alquiler", "venta"] }, "points.1": { $exists: true } }, {
      ...options, projection: { _id: 0, key: 1, "points.p": 1, "points.c": 1 },
    }).toArray(),
  ]);
  const changes = new Map(logs.map(log => [String(log.key), priceChanges(log.points)]));
  const listings = sales as unknown as PublicSaleListing[];
  return {
    adverts: [...homes.flatMap(home => rentAdverts(home, changes, today)), ...listings.map(row => saleAdvert(row, changes))],
    rentals: rentalOpportunityListings(homes as unknown as Parameters<typeof rentalOpportunityListings>[0]), sales: listings,
  };
}

export async function loadPanelMeta(): Promise<PanelMeta | null> {
  return await appConnection().collection(PANEL_METAS).findOne({ key: "uy" }, { projection: { _id: 0 } }) as unknown as PanelMeta | null;
}

/** PURE. Why a run must not replace the last one: a source that failed looks like a market that shrank. */
export function panelRefusal(next: PanelMeta, previous: PanelMeta | null): string | null {
  for (const operation of ["rent", "sale"] as const) {
    const now = next.rows[operation], before = previous?.rows[operation];
    if (!now.total) return `${operation}: no adverts`;
    if (before && now.total < 0.6 * before.total) return `${operation}: ${now.total} adverts against ${before.total}`;
    if (before && now.estimated < 0.6 * before.estimated) return `${operation}: ${now.estimated} estimates against ${before.estimated}`;
  }
  // Not the adverts with weeks: those also fall, and should, the day a portal comes out badly.
  if (previous && next.departures < 0.6 * previous.departures) return `${next.departures} departures against ${previous.departures}`;
  return null;
}

/** Writes the rows, then removes what is gone, and the meta last: a page never sees an empty panel. */
export async function savePanel({ rows, agencies, meta, estimator }: PanelResult): Promise<{ removed: number }> {
  const db = appConnection().db!, stored = db.collection(PANEL_ROWS), names = db.collection(PANEL_AGENCIES), metas = db.collection(PANEL_METAS), homes = db.collection(PANEL_HOMES);
  await Promise.all([
    stored.createIndex({ id: 1 }, { unique: true }), stored.createIndex({ agencyId: 1, operation: 1 }), stored.createIndex({ zone: 1, propertyType: 1, bedrooms: 1 }),
    names.createIndex({ id: 1 }, { unique: true }), names.createIndex({ "names.node": 1 }), metas.createIndex({ key: 1 }, { unique: true }), homes.createIndex({ id: 1 }, { unique: true }),
    ...["barrio", "localidad", "departamento"].map(scope => homes.createIndex({ [`home.scopes.${scope}`]: 1, operation: 1, "home.propertyType": 1, "home.bedrooms": 1 })),
  ]);
  let removed = 0;
  for (const [collection, documents] of [[stored, rows], [names, agencies], [homes, estimator.homes]] as const) {
    const ids = new Set(documents.map(document => document.id));
    for (let offset = 0; offset < documents.length; offset += BATCH) {
      await collection.bulkWrite(documents.slice(offset, offset + BATCH).map(document => ({
        replaceOne: { filter: { id: document.id }, replacement: { ...document }, upsert: true },
      })), { ordered: false });
    }
    const gone = (await collection.find({}, { projection: { _id: 0, id: 1 } }).toArray()).flatMap(({ id }) => (ids.has(id) ? [] : [id]));
    for (let offset = 0; offset < gone.length; offset += BATCH) await collection.deleteMany({ id: { $in: gone.slice(offset, offset + BATCH) } });
    if (collection === stored) removed = gone.length;
  }
  await metas.replaceOne({ key: "estimator" }, { key: "estimator", ...estimator.model }, { upsert: true });
  await metas.replaceOne({ key: "uy" }, { ...meta }, { upsert: true });
  return { removed };
}
