// Reading and writing the cortacésped directory in the APP database.
import { CortacespedListingModel } from "../models/CortacespedListing";
import { CortacespedMetaModel } from "../models/CortacespedMeta";
import { listingStore } from "../equipar/listingStore";
import type { CortacespedListingRow, CortacespedMeta } from "./types";

export const CORTACESPED_META_KEY = "cortadoras-de-cesped-uruguay";

/**
 * Days a row stays in the directory after the last run that saw it. The job runs once a day, so 3
 * survives one failed or late run without ever showing a week-old advert.
 */
export const CORTACESPED_FRESH_DAYS = 3;

export const {
  countFresh: countFreshListings,
  save: saveCortacespedListings,
  repairTitles: repairCortacespedListingsTitles,
} = listingStore<CortacespedListingRow>(CortacespedListingModel, CORTACESPED_FRESH_DAYS);

export async function saveCortacespedMeta(meta: CortacespedMeta): Promise<void> {
  await CortacespedMetaModel.updateOne(
    { key: CORTACESPED_META_KEY },
    { $set: { ...meta, key: CORTACESPED_META_KEY } },
    { upsert: true }
  );
}
