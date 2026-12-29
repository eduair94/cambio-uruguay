// Reading and writing the technology directories in the APP database.
import { listingStore } from "../equipar/listingStore";
import { TecnologiaListingModel } from "../models/TecnologiaListing";
import { TecnologiaMetaModel } from "../models/TecnologiaMeta";
import type { TecnologiaListingRow, TecnologiaMeta } from "./types";

export const TECNOLOGIA_META_KEY = "tecnologia-uruguay";

/** Days a row stays after the last run that saw it: 3 survives one failed or late daily run. */
export const TECNOLOGIA_FRESH_DAYS = 3;

export const {
  countFresh: countFreshTecnologia,
  save: saveTecnologiaListings,
  repairTitles: repairTecnologiaTitles,
} = listingStore<TecnologiaListingRow>(TecnologiaListingModel, TECNOLOGIA_FRESH_DAYS);

export async function saveTecnologiaMeta(meta: TecnologiaMeta): Promise<void> {
  await TecnologiaMetaModel.updateOne({ key: TECNOLOGIA_META_KEY }, { $set: { ...meta, key: TECNOLOGIA_META_KEY } }, { upsert: true });
}
