// The copy of a rental that is no longer on offer, made before the directory deletes it: a property
// whose Facebook advert was let goes within the hour, photos and description included.
import { appConnection } from "../appdb";
import { keepClosedRows, keptAlready } from "../closedlistings/snapshots";
import { marketAdvertId } from "../pricehistory/marketLog";
import { recomputeFromOffers } from "./store";
import type { RentalOffer, RentalProperty } from "./types";

type Match = (offer: RentalOffer) => boolean;

/**
 * PURE. The property as those adverts alone described it. The rest of its adverts are another portal's
 * and say nothing of this one. Built without what only the dedupe needs and without the contact and
 * the name of a private person: they put them in an advert that is no longer there.
 */
export function closedRentalRow(property: RentalProperty, match: Match): Record<string, unknown> | null {
  const closed = property.offers.filter(match);
  if (!closed.length) return null;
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

export async function keepClosedRentals(properties: readonly RentalProperty[], match: Match, now: Date): Promise<number> {
  return keepClosedRows("alquileres", properties.flatMap(property => closedRentalRow(property, match) ?? []), now);
}

/**
 * The rentals a portal said are down (sync_closed_listings.ts), copied while the directory still has
 * them: it deletes a property 21 days after it was last seen, and asks from the tenth.
 */
export async function keepConfirmedRentals(adverts: ReadonlyArray<{ advertId: string; propertyKey: string }>, now: Date): Promise<number> {
  const kept = await keptAlready("alquileres", adverts.map(advert => advert.propertyKey));
  const wanted = adverts.filter(advert => advert.propertyKey && !kept.has(advert.propertyKey));
  if (!wanted.length) return 0;
  const ids = new Set(wanted.map(advert => advert.advertId));
  const properties = (await appConnection().db!.collection("rentallistings")
    .find({ key: { $in: wanted.map(advert => advert.propertyKey) } }, { projection: { _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }, maxTimeMS: 60_000 })
    .toArray()) as unknown as RentalProperty[];
  return keepClosedRentals(properties, offer => ids.has(marketAdvertId(offer.source, offer.listingId) ?? ""), now);
}
