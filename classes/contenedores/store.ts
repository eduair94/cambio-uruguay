// Reading and writing the container directory in the APP database. The upsert and the prune are
// IMPORTED from equipar, like cortacésped's: "everything is rewritten except `firstSeen`" is one rule.
import { equiparListingPruneCutoff, equiparListingUpsert } from "../equipar/store";
import { ContenedorListingModel } from "../models/ContenedorListing";
import { ContenedorMetaModel } from "../models/ContenedorMeta";
import { FbItemPhotoModel } from "../models/FbItemPhoto";
import { repairStoredFacebookTitles } from "../retail/fbTitleStore";
import type { RetailListing } from "../retail/types";
import type { ContenedorListingRow, ContenedorMeta } from "./types";

export const CONTENEDOR_META_KEY = "contenedores-uruguay";

/** Days a row stays after the last run that saw it: 3 survives one failed or late daily run. */
export const CONTENEDOR_FRESH_DAYS = 3;

const LISTING_BATCH = 500;

/** How many rows the last good run left fresh: the thin-run guard compares against this. */
export async function countFreshContenedores(today: string): Promise<number> {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - CONTENEDOR_FRESH_DAYS * 86_400_000).toISOString().slice(0, 10);
  return ContenedorListingModel.countDocuments({ lastSeen: { $gte: since }, suspect: false });
}

/**
 * The seller's text of the Marketplace adverts whose page currency-fb-photos already read. A card is a
 * title and a price; the size, the bathroom and "sin terreno" are usually in the text.
 */
export async function loadContenedorDescriptions(listings: readonly RetailListing[]): Promise<Map<string, string>> {
  const ids = listings.filter((listing) => listing.source === "facebook").map((listing) => listing.listingId.slice("fb:".length));
  if (!ids.length) return new Map();
  const docs = await FbItemPhotoModel.find({ id: { $in: ids }, description: { $ne: null } }, { _id: 0, id: 1, description: 1 }).lean();
  return new Map(docs.map((doc) => [`fb:${doc.id}`, String(doc.description)]));
}

export async function saveContenedorListings(
  rows: readonly ContenedorListingRow[],
  today: string
): Promise<{ written: number; pruned: number }> {
  let written = 0;
  for (let at = 0; at < rows.length; at += LISTING_BATCH) {
    const batch = rows.slice(at, at + LISTING_BATCH).map(equiparListingUpsert);
    await ContenedorListingModel.bulkWrite(batch as any, { ordered: false });
    written += batch.length;
  }
  const pruned = await ContenedorListingModel.deleteMany({ lastSeen: { $lt: equiparListingPruneCutoff(today) } });
  return { written, pruned: pruned.deletedCount ?? 0 };
}

/** Stored Marketplace titles that still carry a contact (classes/retail/fbTitleStore.ts), cleaned in place. */
export const repairContenedorTitles = (today: string): Promise<number> =>
  repairStoredFacebookTitles(ContenedorListingModel, equiparListingPruneCutoff(today));

export async function saveContenedorMeta(meta: ContenedorMeta): Promise<void> {
  await ContenedorMetaModel.updateOne({ key: CONTENEDOR_META_KEY }, { $set: { ...meta, key: CONTENEDOR_META_KEY } }, { upsert: true });
}
