// The stored half of classes/retail/fbCurrency.ts: rewrites the directory rows of Marketplace that a
// run did not read again but that the same verdict reads as dollars. Shared by equipar and movilidad,
// whose collections keep the same row (`EquiparListingRow`).
import type { Model } from "mongoose";
import { reviewStoredFacebookRows, type StoredFacebookRow } from "./fbCurrency";

/**
 * Applies the verdict to every stored Marketplace row still in pesos and seen since `sinceDay`, and
 * returns how many it rewrote. A category without a MercadoLibre reference in `reference` is left
 * alone, so a run whose MercadoLibre leg failed changes nothing.
 */
export async function repairStoredFacebookCurrency(
  model: Model<any>,
  reference: ReadonlyMap<string, number>,
  usdUyu: number,
  sinceDay: string
): Promise<number> {
  if (!reference.size || !(usdUyu > 0)) return 0;
  const rows = (await model
    .find(
      { source: "facebook", currency: "UYU", category: { $in: [...reference.keys()] }, lastSeen: { $gte: sinceDay } },
      { _id: 0, listingId: 1, title: 1, price: 1, category: 1 }
    )
    .lean()) as unknown as StoredFacebookRow[];
  const fixes = reviewStoredFacebookRows(rows, reference, usdUyu);
  if (!fixes.length) return 0;
  await model.bulkWrite(
    fixes.map((fix) => ({
      updateOne: {
        filter: { listingId: fix.listingId, currency: "UYU" },
        update: { $set: { currency: "USD", priceUyu: fix.priceUyu, currencyInferred: fix.currencyInferred } },
      },
    })),
    { ordered: false }
  );
  return fixes.length;
}
