// Reads what the owners' panel is built from and saves its rows. APP DB, private collections.
import { isPlaceholderPrice } from "../pricehistory/placeholder";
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
export const PANEL_ZONES = "propertypanelzones";
export const PANEL_METAS = "propertypanelmetas";
/** The adverts the estimator compares a home with, and what it learned from all of them (`key: "estimator"`). */
export const PANEL_HOMES = "propertypanelhomes";

const DAY = 86_400_000;
const HOMES = ["apartamento", "casa"];
const BATCH = 1_000;
const isoDay = (day: number): string | null => (Number.isFinite(day) ? new Date(day * DAY).toISOString().slice(0, 10) : null);
const money = (amount: unknown, currency: unknown): PanelListing["price"] | null =>
  (typeof amount === "number" && amount > 0 && (currency === "USD" || currency === "UYU") ? { amount, currency } : null);

type PriceMove = Pick<PanelListing, "changes" | "changedPct" | "lastPct" | "changedOn">;
type PricePoint = { d: string; p: number; c: string };
type PriceLogs = ReadonlyMap<string, readonly PricePoint[]>;
const STILL: PriceMove = { changes: 0, changedPct: null, lastPct: null, changedOn: null };
const pctBetween = (from: number, to: number): number | null => (to / from > 1 / 3 && to / from < 3 ? Number((100 * (to / from - 1)).toFixed(1)) : null);

/** PURE. How the price of an advert moved, in the currency it has now: an advert that goes from dollars to
 *  pesos did not change its price a thousand times over. A price cut to a third or tripled was a typo
 *  somebody put right: it counts as a change and says no percentage. The log is written once a day and the
 *  catalogue every hour, so the price of today closes it (`now`): not one that says «ask» («11111»), which
 *  the log never takes and would count as a change every day. */
export function priceMove(logged: readonly PricePoint[] | undefined, now?: PricePoint): PriceMove {
  const points = [...(logged ?? []), ...(now && logged?.length && !isPlaceholderPrice(now.p) ? [now] : [])], last = points.at(-1);
  if (!last) return STILL;
  let start = points.length - 1;
  while (start > 0 && points[start - 1]!.c === last.c) start--;
  const own = points.slice(start), moves = own.flatMap((point, i) => (i > 0 && own[i - 1]!.p !== point.p ? [i] : [])), latest = moves.at(-1);
  if (latest === undefined) return STILL;
  return { changes: moves.length, changedPct: pctBetween(own[0]!.p, last.p), lastPct: pctBetween(own[latest - 1]!.p, own[latest]!.p), changedOn: own[latest]!.d };
}
const moveOf = (logs: PriceLogs, key: string, price: PanelListing["price"], today: number): PriceMove =>
  priceMove(logs.get(key), { d: isoDay(today)!, p: price.amount, c: price.currency });

/** PURE. The offers of a rental, one advert each; `live` while we have seen them in the last ten days. */
export function rentAdverts(home: any, logs: PriceLogs, today: number): PanelListing[] {
  return (home.offers ?? []).flatMap((offer: any): PanelListing[] => {
    const own = offer.identity ?? home, price = money(offer.price, offer.currency);
    if (!price || !HOMES.includes(own.propertyType)) return [];
    const listingId = String(offer.listingId);
    return [{
      id: `rent:${offer.source}:${listingId.replace(new RegExp(`^${offer.source}:`), "")}`, operation: "rent", source: offer.source, listingId, page: home.key, url: offer.url,
      title: offer.title ?? "", sellerName: offer.sellerName ?? "", agencyKey: offer.agency?.key ?? null,
      owner: offer.sellerType === "particular" || offer.ownerDirect?.declared === true,
      department: own.department ?? "", neighborhood: own.neighborhood ?? "", propertyType: own.propertyType, bedrooms: own.bedrooms ?? null,
      areaM2: offer.details?.builtArea || offer.details?.totalArea || own.area || null, price, ...(offer.currencyInferred === true && { currencyInferred: true as const }),
      since: isoDay(publishedDay(offer.firstSeen, offer.publishedAt)), ...moveOf(logs, `alquiler:${listingId}`, price, today),
      live: today - dayOf(offer.lastSeen) <= RENTAL_DEPARTURE_DAYS,
    }];
  });
}

export function saleAdvert(row: PublicSaleListing, logs: PriceLogs, today: number): PanelListing {
  return {
    id: row.id, operation: "sale", source: row.source, listingId: row.listingId, page: row.key, url: row.url, title: row.title, sellerName: row.sellerName,
    agencyKey: row.agency?.key ?? null, owner: row.sellerType === "particular" || row.ownerDirect?.declared === true,
    department: row.department, neighborhood: row.neighborhood, propertyType: row.propertyType, bedrooms: row.bedrooms,
    areaM2: row.areas.built ?? row.areas.total ?? row.areas.reported ?? null, price: row.price, ...(row.currencyInferred && { currencyInferred: true as const }),
    since: isoDay(publishedDay(row.firstSeen, row.publishedAt)), ...moveOf(logs, `venta:${row.key}`, row.price, today),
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
      ...options, projection: { _id: 0, key: 1, "points.d": 1, "points.p": 1, "points.c": 1 },
    }).toArray(),
  ]);
  const moves: PriceLogs = new Map(logs.map(log => [String(log.key), log.points]));
  const listings = sales as unknown as PublicSaleListing[];
  return {
    adverts: [...homes.flatMap(home => rentAdverts(home, moves, today)), ...listings.map(row => saleAdvert(row, moves, today))],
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
export async function savePanel({ rows, agencies, zones, meta, estimator }: PanelResult): Promise<{ removed: number }> {
  const db = appConnection().db!, stored = db.collection(PANEL_ROWS), names = db.collection(PANEL_AGENCIES), metas = db.collection(PANEL_METAS), homes = db.collection(PANEL_HOMES), places = db.collection(PANEL_ZONES);
  await Promise.all([
    stored.createIndex({ id: 1 }, { unique: true }), stored.createIndex({ agencyId: 1, operation: 1 }), stored.createIndex({ zone: 1, propertyType: 1, bedrooms: 1 }), stored.createIndex({ page: 1 }), places.createIndex({ id: 1 }, { unique: true }),
    names.createIndex({ id: 1 }, { unique: true }), names.createIndex({ "names.node": 1 }), metas.createIndex({ key: 1 }, { unique: true }), homes.createIndex({ id: 1 }, { unique: true }),
    ...["barrio", "localidad", "departamento"].map(scope => homes.createIndex({ [`home.scopes.${scope}`]: 1, operation: 1, "home.propertyType": 1, "home.bedrooms": 1 })),
  ]);
  let removed = 0;
  for (const [collection, documents] of [[stored, rows], [names, agencies], [places, zones], [homes, estimator.homes]] as const) {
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
