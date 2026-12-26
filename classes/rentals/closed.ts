// The copy of a rental that is no longer on offer, made before the directory deletes it: a property
// whose Facebook advert was let goes within the hour, photos and description included.
import { appConnection } from "../appdb";
import { CLOSED_SNAPSHOTS, keepClosedRows } from "../closedlistings/snapshots";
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
