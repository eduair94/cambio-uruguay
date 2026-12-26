// The copy of a rental that is no longer on offer, made before the directory deletes it: a property
// whose Facebook advert was let goes within the hour, photos and description included.
import { appConnection } from "../appdb";
import { CLOSED_SNAPSHOTS, keepClosedRows } from "../closedlistings/snapshots";
import type { ClosedListing } from "../closedlistings/types";
import { marketAdvertId } from "../pricehistory/marketLog";
import { publicRentalTitle, rentalDescription } from "./details";
import { recomputeFromOffers } from "./store";
import type { RentalOffer, RentalProperty } from "./types";

type Match = (offer: RentalOffer) => boolean;

/**
 * PURE. The property as those adverts alone described it. The rest of its adverts are another portal's
 * and say nothing of this one. Built without what only the dedupe needs and without the contact and
 * the name of a private person: they put them in an advert that is no longer there. The texts are
 * cleaned here again, because the stored ones may be older than the cleaning.
 * `earlier`: the adverts of the same home that closed before, already copied; the page tells them all.
 */
export function closedRentalRow(property: RentalProperty, match: Match, earlier: readonly RentalOffer[] = []): Record<string, unknown> | null {
  const closing = property.offers.filter(match);
  if (!closing.length) return null;
  const again = new Set(closing.map(offer => offer.listingId));
  const closed = [...closing, ...earlier.filter(offer => !again.has(offer.listingId))].map(offer => ({
    ...offer,
    title: publicRentalTitle(offer.title),
    details: offer.details ? { ...offer.details, description: rentalDescription(offer.details.description) } : offer.details,
  }));
  const { addressKey: _addressKey, offers, ...row } = recomputeFromOffers(property, closed);
  // The same home: what the detail readers added to the property (its point, its rooms) stays true.
  for (const field of ["address", "latitude", "longitude", "bedrooms", "bathrooms", "area"] as const) {
    if (row[field] === null || row[field] === "") Object.assign(row, { [field]: property[field] });
  }
  const { officialZone, priceDrop } = property as RentalProperty & { officialZone?: unknown; priceDrop?: unknown };
  return {
    ...row,
    ...(officialZone ? { officialZone } : {}),
    ...(priceDrop ? { priceDrop } : {}),
    offers: offers.map(({ identity: _identity, publicContact: _contact, ...offer }) => ({
      ...offer,
      sellerName: offer.sellerType === "inmobiliaria" ? offer.sellerName : "",
    })),
    advertIds: closed.flatMap(offer => marketAdvertId(offer.source, offer.listingId) ?? []),
  };
}

const copies = () => appConnection().db!.collection(CLOSED_SNAPSHOTS.alquileres.collection);
const BATCH = 500;

export async function keepClosedRentals(properties: readonly RentalProperty[], match: Match, now: Date): Promise<number> {
  const closing = properties.filter(property => property.offers.some(match));
  let kept = 0;
  for (let index = 0; index < closing.length; index += BATCH) {
    const batch = closing.slice(index, index + BATCH);
    const stored = await copies().find({ key: { $in: batch.map(property => property.key) } }, { projection: { _id: 0, key: 1, offers: 1 }, maxTimeMS: 30_000 }).toArray();
    const earlier = new Map(stored.map(row => [String(row.key), row.offers as RentalOffer[]]));
    kept += await keepClosedRows("alquileres", batch.flatMap(property => closedRentalRow(property, match, earlier.get(property.key)) ?? []), now);
  }
  return kept;
}

/**
 * The rentals a portal said are down (sync_closed_listings.ts), copied while the directory still has
 * them: it deletes a property 21 days after it was last seen, and asks from the tenth.
 */
export async function keepConfirmedRentals(adverts: ReadonlyArray<{ advertId: string; propertyKey: string }>, now: Date): Promise<number> {
  // By advert and not by property: another advert of the same home may have closed, and been copied, before.
  const stored = await copies().find({ key: { $in: adverts.map(advert => advert.propertyKey) } }, { projection: { _id: 0, advertIds: 1 }, maxTimeMS: 30_000 }).toArray();
  const kept = new Set(stored.flatMap(row => (row.advertIds as string[] | undefined) ?? []));
  const wanted = adverts.filter(advert => advert.propertyKey && !kept.has(advert.advertId));
  if (!wanted.length) return 0;
  const ids = new Set(wanted.map(advert => advert.advertId));
  const properties = (await appConnection().db!.collection("rentallistings")
    .find({ key: { $in: wanted.map(advert => advert.propertyKey) } }, { projection: { _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }, maxTimeMS: 60_000 })
    .toArray()) as unknown as RentalProperty[];
  return keepClosedRentals(properties, offer => ids.has(marketAdvertId(offer.source, offer.listingId) ?? ""), now);
}

/** What `closedlistings` says of a Facebook rental, as far as its copy needs it. */
type ToldRental = Pick<ClosedListing, "id" | "image">;
const advertIdOf = (told: ToldRental): string => told.id.replace(/^fb:/, "facebook:");

/**
 * PURE. The property of a Facebook advert the directory had already deleted when Facebook said it was
 * let, from the record of its departure (./departures.ts) and the description its own page gave. Facebook
 * gives no publication date or address, so neither is here.
 */
export function departedRental(departure: Record<string, any>, description: string, image: string | null): RentalProperty {
  const { propertyKey, advertId, agency, prices: _prices, outcome: _outcome, returns: _returns, recordedAt: _recorded, daysListed: _days, ...facts } = departure;
  const { propertyType, department, neighborhood, officialZone, latitude, longitude, bedrooms, bathrooms, area, currencyInferred, stayPriceSuspect, ...advert } = facts;
  const item = String(advertId).slice("facebook:".length);
  const offer = {
    ...advert,
    ...(currencyInferred ? { currencyInferred } : {}),
    ...(stayPriceSuspect ? { stayPriceSuspect } : {}),
    listingId: `facebook:${item}`,
    url: `https://www.facebook.com/marketplace/item/${item}/`,
    sellerName: agency ?? "",
    image,
    details: { description, images: image ? [image] : [], builtArea: null, totalArea: null, landArea: null, terraceArea: null, amenities: [], guaranteeText: "" },
  } as unknown as RentalOffer;
  return {
    ...advert, key: propertyKey, propertyType, department, neighborhood, officialZone, latitude, longitude, bedrooms, bathrooms, area,
    address: "", addressKey: "", offers: [offer], sources: ["facebook"], freshAt: departure.firstSeen,
  } as unknown as RentalProperty;
}

/** The Facebook rentals told as closed that nobody copied in time, rebuilt from what was kept of each. */
export async function keepDepartedRentals(told: readonly ToldRental[], now: Date): Promise<number> {
  const db = appConnection().db!;
  const read = (collection: string, filter: Record<string, unknown>, projection: Record<string, number>) =>
    db.collection(collection).find(filter, { projection: { _id: 0, ...projection }, maxTimeMS: 30_000 }).toArray();
  const stored = await read(CLOSED_SNAPSHOTS.alquileres.collection, { advertIds: { $in: told.map(advertIdOf) } }, { advertIds: 1 });
  const kept = new Set(stored.flatMap(row => row.advertIds as string[]));
  const wanted = new Map(told.filter(row => !kept.has(advertIdOf(row))).map(row => [advertIdOf(row), row]));
  if (!wanted.size) return 0;
  const [departures, pages] = await Promise.all([
    read("rentaldepartures", { advertId: { $in: [...wanted.keys()] } }, {}),
    read("rentalfacebookdetails", { listingId: { $in: [...wanted.keys()] } }, { listingId: 1, description: 1 }),
  ]);
  const descriptions = new Map(pages.map(row => [String(row.listingId), String(row.description ?? "")]));
  // Two adverts of one home are one property, like in the directory.
  const homes = new Map<string, RentalProperty>();
  for (const departure of departures) {
    if (!departure.propertyKey) continue;
    const id = String(departure.advertId);
    const property = departedRental(departure, descriptions.get(id) ?? "", wanted.get(id)!.image);
    const known = homes.get(property.key);
    if (known) known.offers.push(...property.offers);
    else homes.set(property.key, property);
  }
  return keepClosedRentals([...homes.values()], () => true, now);
}
