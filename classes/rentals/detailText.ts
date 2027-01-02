// The advert's own text, for the portals whose search card brings none: Mercado Libre (mlDetail.ts) and
// Casasweb (casaswebDetail.ts). Like the photos (detailImages.ts): the detail job writes it as soon as it
// reads it, and the harvest puts it back, because the fresh card replaces the stored offer.
import { appConnection } from "../appdb";
import { rentalDescription, rentalOfferDetails } from "./details";

/** The text on the stored advert, right away, only while it shows none. Returns whether it was written. */
export async function writeOfferDescription(target: { key: string; listingId: string }, description: string): Promise<boolean> {
  if (!description) return false;
  const listings = appConnection().collection("rentallistings");
  const row = await listings.findOne({ key: target.key }, { projection: { "offers.listingId": 1, "offers.details.description": 1 } });
  const offers: Array<{ listingId?: unknown; details?: { description?: unknown } }> = row && Array.isArray(row.offers) ? row.offers : [];
  const offer = offers.find(item => item?.listingId === target.listingId);
  if (!offer || (typeof offer.details?.description === "string" && offer.details.description)) return false;
  const result = offer.details
    ? await listings.updateOne(
        { key: target.key },
        { $set: { "offers.$[o].details.description": rentalDescription(description) } },
        { arrayFilters: [{ "o.listingId": target.listingId, "o.details": { $type: "object" }, "o.details.description": { $in: ["", null] } }] }
      )
    : await listings.updateOne(
        { key: target.key },
        { $set: { "offers.$[o].details": rentalOfferDetails({ description }) } },
        { arrayFilters: [{ "o.listingId": target.listingId, "o.details": { $exists: false } }] }
      );
  return result.modifiedCount > 0;
}
