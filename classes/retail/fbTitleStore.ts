// The stored half of classes/publicText.ts for the Marketplace rows of the directories that keep an
// `EquiparListingRow` (equipar, movilidad, cortacésped). A run only rewrites the adverts it reads
// again, so a title saved before the cleaner existed (or before it learned a new way of writing a
// number) kept the seller's phone on the page until the row left its window.
import type { Model } from "mongoose";
import { publicTitle } from "../publicText";

export interface StoredTitleRow {
  listingId: string;
  title: string;
}

export interface StoredTitleFix {
  listingId: string;
  /** The stored title the verdict was read from: the write only applies while it is still there. */
  from: string;
  to: string;
}

/** The stored titles that still carry a contact, with the one each should have. */
export function reviewStoredFacebookTitles(rows: readonly StoredTitleRow[]): StoredTitleFix[] {
  return rows.flatMap(({ listingId, title }) => {
    if (typeof title !== "string") return [];
    const to = publicTitle(title);
    return to === title ? [] : [{ listingId, from: title, to }];
  });
}

/**
 * Cleans in place every stored Marketplace title seen since `sinceDay` and returns how many it
 * rewrote. Reads two fields and writes only the differences: 42.470 equipar rows took 0,7 s
 * (22/12/2026), 109 of them to fix.
 */
export async function repairStoredFacebookTitles(model: Model<any>, sinceDay: string): Promise<number> {
  const rows = (await model
    .find({ source: "facebook", lastSeen: { $gte: sinceDay } }, { _id: 0, listingId: 1, title: 1 })
    .lean()) as unknown as StoredTitleRow[];
  const fixes = reviewStoredFacebookTitles(rows);
  if (!fixes.length) return 0;
  await model.bulkWrite(
    fixes.map((fix) => ({
      updateOne: {
        filter: { listingId: fix.listingId, title: fix.from },
        update: { $set: { title: fix.to } },
      },
    })),
    { ordered: false }
  );
  return fixes.length;
}
