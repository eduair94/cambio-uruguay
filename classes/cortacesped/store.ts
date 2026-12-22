// Reading and writing the cortacésped directory in the APP database.
//
// The upsert and the prune are IMPORTED from equipar, like movilidad's: "everything is rewritten
// except `firstSeen`, which only the insert writes" is one rule, and a fix there must be a fix here.
import { CortacespedListingModel } from "../models/CortacespedListing";
import { CortacespedMetaModel } from "../models/CortacespedMeta";
import { equiparListingPruneCutoff, equiparListingUpsert } from "../equipar/store";
import { repairStoredFacebookTitles } from "../retail/fbTitleStore";
import type { CortacespedListingRow, CortacespedMeta } from "./types";

export const CORTACESPED_META_KEY = "cortadoras-de-cesped-uruguay";

/**
 * Days a row stays in the directory after the last run that saw it. The job runs once a day, so 3
 * survives one failed or late run without ever showing a week-old advert.
 */
export const CORTACESPED_FRESH_DAYS = 3;

const LISTING_BATCH = 500;

/** How many rows the last good run left fresh: the thin-run guard compares against this. */
export async function countFreshListings(today: string): Promise<number> {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - CORTACESPED_FRESH_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return CortacespedListingModel.countDocuments({ lastSeen: { $gte: since }, suspect: false });
}

export async function saveCortacespedListings(
  rows: readonly CortacespedListingRow[],
  today: string
): Promise<{ written: number; pruned: number }> {
  let written = 0;
  for (let at = 0; at < rows.length; at += LISTING_BATCH) {
    const batch = rows.slice(at, at + LISTING_BATCH).map(equiparListingUpsert);
    await CortacespedListingModel.bulkWrite(batch as any, { ordered: false });
    written += batch.length;
  }
  const pruned = await CortacespedListingModel.deleteMany({ lastSeen: { $lt: equiparListingPruneCutoff(today) } });
  return { written, pruned: pruned.deletedCount ?? 0 };
}

/** Stored Marketplace titles that still carry a contact (classes/retail/fbTitleStore.ts), cleaned in place. */
export const repairCortacespedListingsTitles = (today: string): Promise<number> =>
  repairStoredFacebookTitles(CortacespedListingModel, equiparListingPruneCutoff(today));

export async function saveCortacespedMeta(meta: CortacespedMeta): Promise<void> {
  await CortacespedMetaModel.updateOne(
    { key: CORTACESPED_META_KEY },
    { $set: { ...meta, key: CORTACESPED_META_KEY } },
    { upsert: true }
  );
}
