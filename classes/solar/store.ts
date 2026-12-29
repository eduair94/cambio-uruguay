// Reading and writing the solar equipment directory in the APP database.
import { listingStore } from "../equipar/listingStore";
import { SolarListingModel } from "../models/SolarListing";
import { SolarMetaModel } from "../models/SolarMeta";
import type { SolarListingRow, SolarMeta } from "./types";

export const SOLAR_META_KEY = "paneles-solares-equipos";

/** Days a row stays after the last run that saw it: 3 survives one failed or late daily run. */
export const SOLAR_FRESH_DAYS = 3;

export const { countFresh: countFreshSolarListings, save: saveSolarListings } = listingStore<SolarListingRow>(
  SolarListingModel,
  SOLAR_FRESH_DAYS
);

export async function saveSolarMeta(meta: SolarMeta): Promise<void> {
  await SolarMetaModel.updateOne({ key: SOLAR_META_KEY }, { $set: { ...meta, key: SOLAR_META_KEY } }, { upsert: true });
}
