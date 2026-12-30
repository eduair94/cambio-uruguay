// Reading and writing the technology directories in the APP database.
import { listingStore } from "../equipar/listingStore";
import { TecnologiaListingModel } from "../models/TecnologiaListing";
import { TecnologiaMetaModel } from "../models/TecnologiaMeta";
import { tecnologiaSpecs } from "./models";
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

/** Reparse still-visible legacy monitor titles without refreshing their stock or prices. */
export async function repairTecnologiaMonitorModes(): Promise<number> {
  const rows = await TecnologiaListingModel.find({
    category: "monitor",
    "specs.modosPantalla": { $exists: false },
  }).select({ listingId: 1, title: 1 }).lean();
  let written = 0;
  for (let i = 0; i < rows.length; i += 200) {
    const batch = rows.slice(i, i + 200).map(({ listingId, title }) => ({
      updateOne: {
        filter: { listingId, title, category: "monitor", "specs.modosPantalla": { $exists: false } },
        update: { $set: { specs: tecnologiaSpecs("monitor", title) } },
        timestamps: false,
      },
    }));
    const result = await TecnologiaListingModel.bulkWrite(batch, { ordered: false });
    written += result.modifiedCount;
  }
  return written;
}
