// Reading and writing the solar equipment directory in the APP database. The upsert and the prune are
// IMPORTED from equipar, like cortacésped's: "everything is rewritten except `firstSeen`" is one rule.
import { equiparListingPruneCutoff, equiparListingUpsert } from "../equipar/store";
import { SolarListingModel } from "../models/SolarListing";
import { SolarMetaModel } from "../models/SolarMeta";
import type { SolarListingRow, SolarMeta } from "./types";

export const SOLAR_META_KEY = "paneles-solares-equipos";

/** Days a row stays after the last run that saw it: 3 survives one failed or late daily run. */
export const SOLAR_FRESH_DAYS = 3;

const LISTING_BATCH = 500;

/** How many rows the last good run left fresh: the thin-run guard compares against this. */
export async function countFreshSolarListings(today: string): Promise<number> {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - SOLAR_FRESH_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return SolarListingModel.countDocuments({ lastSeen: { $gte: since }, suspect: false });
}

export async function saveSolarListings(
  rows: readonly SolarListingRow[],
  today: string
): Promise<{ written: number; pruned: number }> {
  let written = 0;
  for (let at = 0; at < rows.length; at += LISTING_BATCH) {
    const batch = rows.slice(at, at + LISTING_BATCH).map(equiparListingUpsert);
    await SolarListingModel.bulkWrite(batch as any, { ordered: false });
    written += batch.length;
  }
  const pruned = await SolarListingModel.deleteMany({ lastSeen: { $lt: equiparListingPruneCutoff(today) } });
  return { written, pruned: pruned.deletedCount ?? 0 };
}

export async function saveSolarMeta(meta: SolarMeta): Promise<void> {
  await SolarMetaModel.updateOne({ key: SOLAR_META_KEY }, { $set: { ...meta, key: SOLAR_META_KEY } }, { upsert: true });
}
