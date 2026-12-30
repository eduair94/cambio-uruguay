// The record of rental adverts that LEFT the market: one private document per advert, kept for good.
//
// Until 2026-12-22 nothing remained of them. A property nobody publishes is deleted 21 days after it
// was last seen (`pruneStaleRentals`), about 1.500 a day, and its price series goes at 120 days. How
// long a home takes to be let, at what price and in which barrio is exactly what those rows knew.
//
// An advert that disappears is ASSUMED rented, and the word stays in the data: `outcome` says what
// the assumption rests on, because absence alone is weak evidence. Measured that day over the 33.000
// adverts unseen for 3+ days: 31 % of Mercado Libre's and 40 % of El País' had a later twin (same
// publisher, title, bedrooms and barrio), i.e. they were republished, not let. Cars taught the same
// lesson the hard way (classes/autos/saleSpeed.ts): never publish a lifespan as "days to let".
//
// Private: no API reads this collection. Only an agency's name is kept, never a private person's.
import { appConnection } from "../appdb";
import { facebookItemIdOfRow } from "../fbphotos/sources";
import type { UnavailableItem, UnavailableState } from "../fbphotos/unavailable";
import { MARKET_LOG_COLLECTION } from "../marketseries/store";
import { marketAdvertId } from "../pricehistory/marketLog";
import { publicRentalTitle } from "./details";
import { ML_SELLER_PLACEHOLDER } from "./mlDetail";
import { flatten } from "./normalize";
import { takenStatus } from "./sources/social/caption";
import type { RentalProperty, RentalSource } from "./types";

export const RENTAL_DEPARTURES_COLLECTION = "rentaldepartures";
/** Days unseen before an advert counts as gone: the same 10 after which the directory hides it. */
export const RENTAL_DEPARTURE_DAYS = 10;
/** A twin may be published up to this many days before its original was last seen. */
const REPUBLISH_OVERLAP_DAYS = 3;

/**
 * `assumed_rented`: gone from a portal that is being read normally, with no twin. An assumption.
 * `marked_rented`: its own title already said "alquilado" or "reservado". The strongest evidence.
 * `republished`: the same publisher put the same home up again. Not let.
 * `unverified`: its portal failed or came back short in this run, so absence proves nothing yet; or
 *   Facebook answered that the advert is gone or hidden, without saying why.
 * `returned`: the same advert was seen again later.
 */
export type RentalDepartureOutcome = "assumed_rented" | "marked_rented" | "republished" | "unverified" | "returned";

/** One advert as the judgement needs it. */
export interface DepartureAdvert {
  advertId: string;
  propertyKey: string;
  source: RentalSource;
  title: string;
  sellerName: string;
  bedrooms: number | null;
  neighborhood: string;
  priceUyu: number;
  firstSeen: string;
  lastSeen: string;
}

export interface DepartureVerdict {
  advert: DepartureAdvert;
  outcome: Exclude<RentalDepartureOutcome, "returned">;
}

const shiftDay = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00.000Z`) + days * 86_400_000).toISOString().slice(0, 10);

const sellerOf = (advert: DepartureAdvert): string => flatten(advert.sellerName || "").trim();
const ML_UNNAMED = flatten(ML_SELLER_PLACEHOLDER);

/**
 * Same publisher, same words, same home. Without a publisher's name the price has to match too.
 * Mercado Libre's publisher is compared apart (`samePublisher`): its adverts were all stored under
 * one placeholder until the card's store was read (2026-12-30).
 */
function twinKey(advert: DepartureAdvert): string {
  return [
    advert.source,
    advert.source === "mercadolibre" ? "" : sellerOf(advert) || `price:${advert.priceUyu}`,
    flatten(advert.title).replace(/\s+/g, " ").trim(),
    advert.bedrooms ?? "",
    flatten(advert.neighborhood || "").trim(),
  ].join("|");
}

/**
 * On Mercado Libre, an advert stored without a name may be the named store's. With only one of the
 * two named, the price has to match (2 %, for a dollar rent converted on two days): a generic title
 * at another price is somebody else's home, and a republication on record is never taken back.
 */
function samePublisher(a: DepartureAdvert, b: DepartureAdvert): boolean {
  if (a.source !== "mercadolibre") return true;
  const [one, other] = [sellerOf(a), sellerOf(b)];
  if (one === other) return true;
  return (one === ML_UNNAMED || other === ML_UNNAMED) && Math.abs(a.priceUyu - b.priceUyu) <= 0.02 * Math.min(a.priceUyu, b.priceUyu);
}

/**
 * PURE. Which stored adverts are gone, and what their absence says. `stored` may hold an advert
 * twice (a property split half-way): its latest reading is the one that counts. The twin does not
 * have to be alive, so in a chain of republications only the last link is assumed rented.
 */
export function judgeDepartures(input: {
  stored: readonly DepartureAdvert[];
  /** What this run read, new adverts included. */
  harvested: readonly DepartureAdvert[];
  healthySources: ReadonlySet<string>;
  today: string;
}): DepartureVerdict[] {
  const seenNow = new Set(input.harvested.map((advert) => advert.advertId));
  const latest = new Map<string, DepartureAdvert>();
  for (const advert of [...input.stored, ...input.harvested]) {
    const known = latest.get(advert.advertId);
    if (!known) latest.set(advert.advertId, advert);
    else {
      const newer = advert.lastSeen > known.lastSeen ? advert : known;
      latest.set(advert.advertId, { ...newer, firstSeen: advert.firstSeen < known.firstSeen ? advert.firstSeen : known.firstSeen });
    }
  }

  const twins = new Map<string, DepartureAdvert[]>();
  for (const advert of latest.values()) {
    const key = twinKey(advert);
    const group = twins.get(key);
    if (group) group.push(advert);
    else twins.set(key, [advert]);
  }

  const cutoff = shiftDay(input.today, -RENTAL_DEPARTURE_DAYS);
  const verdicts: DepartureVerdict[] = [];
  for (const advert of latest.values()) {
    if (seenNow.has(advert.advertId) || advert.lastSeen > cutoff) continue;
    const from = shiftDay(advert.lastSeen, -REPUBLISH_OVERLAP_DAYS);
    const republished = twins
      .get(twinKey(advert))!
      .some((twin) => twin.advertId !== advert.advertId && samePublisher(advert, twin) && twin.firstSeen > advert.firstSeen && twin.firstSeen >= from && twin.lastSeen > advert.lastSeen);
    verdicts.push({
      advert,
      outcome: republished
        ? "republished"
        : takenStatus(advert.title)
          ? "marked_rented"
          : input.healthySources.has(advert.source)
            ? "assumed_rented"
            : "unverified",
    });
  }
  return verdicts;
}

interface StoredDeparture {
  advertId: string;
  lastSeen: string;
  outcome: RentalDepartureOutcome;
}

/**
 * PURE. The verdicts worth writing: new ones, a second departure, or a changed reading. A
 * republication stays one: its twin may already have been pruned when the advert is judged again.
 */
export function changedVerdicts(verdicts: readonly DepartureVerdict[], known: ReadonlyMap<string, StoredDeparture>): DepartureVerdict[] {
  return verdicts.filter(({ advert, outcome }) => {
    const before = known.get(advert.advertId);
    if (!before || before.lastSeen < advert.lastSeen) return true;
    if (before.outcome === outcome || before.outcome === "republished") return false;
    // A portal that fails today does not take back what a healthy run already established.
    return outcome !== "unverified";
  });
}

/** PURE. The kept document: the advert's own facts first, the merged property's where it has none. */
export function departureDocument(verdict: DepartureVerdict, property: RentalProperty, prices: readonly unknown[]): Record<string, unknown> | null {
  const { advert, outcome } = verdict;
  const offer = property.offers
    .filter((row) => marketAdvertId(row.source, row.listingId) === advert.advertId)
    .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen))[0];
  if (!offer) return null;
  const own = offer.identity;
  const listedSince = offer.publishedAt && offer.publishedAt < advert.firstSeen ? offer.publishedAt : advert.firstSeen;
  return {
    advertId: advert.advertId,
    source: advert.source,
    propertyKey: property.key,
    outcome,
    title: publicRentalTitle(offer.title),
    propertyType: own?.propertyType ?? property.propertyType,
    department: own?.department || property.department,
    neighborhood: own?.neighborhood || property.neighborhood,
    officialZone: (property as { officialZone?: unknown }).officialZone ?? null,
    latitude: own?.latitude ?? property.latitude,
    longitude: own?.longitude ?? property.longitude,
    bedrooms: own?.bedrooms ?? property.bedrooms,
    bathrooms: own?.bathrooms ?? property.bathrooms,
    area: own?.area ?? property.area,
    parkingSpaces: offer.parkingSpaces ?? null,
    furnished: offer.furnished ?? null,
    petsAllowed: offer.petsAllowed ?? null,
    guarantees: offer.guarantees ?? [],
    terms: offer.terms ?? [],
    sellerType: offer.sellerType,
    agency: offer.sellerType === "inmobiliaria" ? offer.sellerName || null : null,
    price: offer.price,
    currency: offer.currency,
    currencyInferred: offer.currencyInferred === true,
    stayPriceSuspect: offer.stayPriceSuspect === true,
    priceUyu: offer.priceUyu,
    commonExpenses: offer.commonExpenses,
    commonExpensesCurrency: offer.commonExpensesCurrency,
    /** Every price it asked, from `marketpricelogs`, which forgets it at 120 days. */
    prices,
    publishedAt: offer.publishedAt,
    firstSeen: advert.firstSeen,
    lastSeen: advert.lastSeen,
    /** Days on the market as far as we saw: a floor, never "days to let" (see the header). */
    daysListed: Math.round((Date.parse(advert.lastSeen) - Date.parse(listedSince)) / 86_400_000),
  };
}

const BATCH = 1_000;

function* batches<T>(rows: readonly T[]): Generator<T[]> {
  for (let i = 0; i < rows.length; i += BATCH) yield rows.slice(i, i + BATCH);
}

async function loadStoredAdverts(): Promise<DepartureAdvert[]> {
  const adverts: DepartureAdvert[] = [];
  const cursor = appConnection().collection("rentallistings").find(
    {},
    {
      projection: {
        _id: 0, key: 1, bedrooms: 1, neighborhood: 1, "offers.source": 1, "offers.listingId": 1, "offers.title": 1,
        "offers.sellerName": 1, "offers.priceUyu": 1, "offers.firstSeen": 1, "offers.lastSeen": 1,
      },
      batchSize: 5_000,
    }
  );
  for await (const row of cursor) {
    for (const offer of row.offers ?? []) {
      const advertId = marketAdvertId(offer.source, offer.listingId);
      if (!advertId || !offer.firstSeen || !offer.lastSeen) continue;
      adverts.push({
        advertId, propertyKey: row.key, source: offer.source, title: String(offer.title ?? ""), sellerName: String(offer.sellerName ?? ""),
        bedrooms: row.bedrooms ?? null, neighborhood: String(row.neighborhood ?? ""), priceUyu: offer.priceUyu,
        firstSeen: offer.firstSeen, lastSeen: offer.lastSeen,
      });
    }
  }
  return adverts;
}

/** The adverts of this run, in the shape the judgement reads. */
export function harvestedAdverts(
  listings: readonly { source: RentalSource; listingId: string; title: string; sellerName: string; bedrooms: number | null; neighborhood: string; price: number; currency: string }[],
  today: string,
  usdUyu: number
): DepartureAdvert[] {
  return listings.flatMap((row) => {
    const advertId = marketAdvertId(row.source, row.listingId);
    if (!advertId) return [];
    return [{
      advertId, propertyKey: "", source: row.source, title: row.title, sellerName: row.sellerName, bedrooms: row.bedrooms,
      neighborhood: row.neighborhood, priceUyu: Math.round(row.currency === "USD" ? row.price * usdUyu : row.price), firstSeen: today, lastSeen: today,
    }];
  });
}

/** Adverts on record that this run read again: they had not been let. Safe in the hourly slice. */
export async function markReturnedRentals(harvested: readonly DepartureAdvert[], today: string): Promise<number> {
  const collection = appConnection().collection(RENTAL_DEPARTURES_COLLECTION);
  let returned = 0;
  for (const batch of batches(harvested)) {
    const result = await collection.updateMany(
      { advertId: { $in: batch.map((advert) => advert.advertId) }, outcome: { $ne: "returned" } },
      { $set: { outcome: "returned", returnedAt: today }, $inc: { returns: 1 } }
    );
    returned += result.modifiedCount;
  }
  return returned;
}

export interface DepartureRunSummary {
  gone: number;
  written: number;
  outcomes: Partial<Record<RentalDepartureOutcome, number>>;
}

/**
 * Full run only, BEFORE anything is saved or pruned: a slice of the market cannot tell who is gone,
 * and the save itself drops the adverts of a completely read portal. Writes only what changed.
 */
export async function recordRentalDepartures(input: {
  harvested: readonly DepartureAdvert[];
  healthySources: ReadonlySet<string>;
  today: string;
  dryRun?: boolean;
}): Promise<DepartureRunSummary> {
  return writeDepartures(judgeDepartures({ ...input, stored: await loadStoredAdverts() }), input);
}

/** What Facebook says of an advert it no longer offers, as evidence of a departure. */
const FACEBOOK_OUTCOME: Record<UnavailableState, DepartureVerdict["outcome"]> = {
  // The advertiser pressed «marcar como vendido» or «pendiente»: as strong as «alquilado» in the title.
  sold: "marked_rented",
  reserved: "marked_rented",
  // Deleted or expired, and nobody said why. Not `assumed_rented`: that needs the check for a twin, and
  // this advert leaves the store now, before the twin its publisher may be putting up is read.
  removed: "unverified",
  // Hidden by its own publisher, who may put it back.
  paused: "unverified",
};

/**
 * The stored Facebook adverts that Facebook itself stopped offering (classes/fbphotos/unavailable.ts),
 * put on record before `dropStoredRentalOffers` takes them out. Safe in the hourly slice: it rests on
 * what Facebook said of each advert, not on its absence.
 */
export async function recordFacebookRentalDepartures(
  properties: readonly RentalProperty[],
  unavailable: ReadonlyMap<string, Pick<UnavailableItem, "state">>,
  today: string,
): Promise<DepartureRunSummary> {
  return writeDepartures(facebookDepartures(properties, unavailable), { today });
}

/** PURE. One verdict per stored Facebook advert that is not on offer. */
export function facebookDepartures(
  properties: readonly RentalProperty[],
  unavailable: ReadonlyMap<string, Pick<UnavailableItem, "state">>,
): DepartureVerdict[] {
  return properties.flatMap((property) => property.offers.flatMap((offer) => {
    const item = offer.source === "facebook" ? unavailable.get(facebookOfferItemId(offer) ?? "") : undefined;
    const advertId = item && marketAdvertId(offer.source, offer.listingId);
    if (!item || !advertId || !offer.firstSeen || !offer.lastSeen) return [];
    return [{
      advert: {
        advertId, propertyKey: property.key, source: offer.source, title: String(offer.title ?? ""), sellerName: String(offer.sellerName ?? ""),
        bedrooms: property.bedrooms ?? null, neighborhood: String(property.neighborhood ?? ""), priceUyu: offer.priceUyu,
        firstSeen: offer.firstSeen, lastSeen: offer.lastSeen,
      },
      outcome: FACEBOOK_OUTCOME[item.state],
    }];
  }));
}

/** The Marketplace item of a stored or harvested rental advert; null for any other portal's. */
export const facebookOfferItemId = (offer: { source: string; listingId: string; url?: string | null }): string | null =>
  offer.source === "facebook" ? facebookItemIdOfRow({ listingId: offer.listingId, url: offer.url }) : null;

async function writeDepartures(verdicts: readonly DepartureVerdict[], input: { today: string; dryRun?: boolean }): Promise<DepartureRunSummary> {
  const db = appConnection();
  const collection = db.collection(RENTAL_DEPARTURES_COLLECTION);
  if (!input.dryRun) {
    await collection.createIndex({ advertId: 1 }, { unique: true });
    await collection.createIndex({ outcome: 1, lastSeen: 1 });
  }
  const summary: DepartureRunSummary = { gone: verdicts.length, written: 0, outcomes: {} };
  for (const { outcome } of verdicts) summary.outcomes[outcome] = (summary.outcomes[outcome] ?? 0) + 1;

  for (const batch of batches(verdicts)) {
    const knownRows = await collection
      .find({ advertId: { $in: batch.map(({ advert }) => advert.advertId) } }, { projection: { _id: 0, advertId: 1, lastSeen: 1, outcome: 1 } })
      .toArray();
    const changed = changedVerdicts(batch, new Map(knownRows.map((row) => [String(row.advertId), row as unknown as StoredDeparture])));
    if (!changed.length) continue;
    const [properties, logs] = await Promise.all([
      db.collection("rentallistings")
        .find({ key: { $in: changed.map(({ advert }) => advert.propertyKey) } }, { projection: { _id: 0, "offers.details": 0, "offers.identity.description": 0 } })
        .toArray(),
      db.collection(MARKET_LOG_COLLECTION)
        .find({ key: { $in: changed.map(({ advert }) => `alquiler:${advert.advertId}`) } }, { projection: { _id: 0, advertId: 1, points: 1 } })
        .toArray(),
    ]);
    const byKey = new Map(properties.map((row) => [String(row.key), row as unknown as RentalProperty]));
    const points = new Map(logs.map((row) => [String(row.advertId), row.points ?? []]));
    const operations = changed.flatMap((verdict) => {
      const property = byKey.get(verdict.advert.propertyKey);
      const document = property ? departureDocument(verdict, property, points.get(verdict.advert.advertId) ?? []) : null;
      if (!document) return [];
      return [{ updateOne: {
        filter: { advertId: verdict.advert.advertId },
        update: { $set: document, $setOnInsert: { recordedAt: input.today, returns: 0 } },
        upsert: true,
      } }];
    });
    if (operations.length && !input.dryRun) await collection.bulkWrite(operations as any, { ordered: false });
    summary.written += operations.length;
  }
  return summary;
}
