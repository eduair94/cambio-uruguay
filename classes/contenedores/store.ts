// Reading and writing the container directory in the APP database.
import { listingStore } from "../equipar/listingStore";
import { ContenedorListingModel } from "../models/ContenedorListing";
import { ContenedorMetaModel } from "../models/ContenedorMeta";
import { FbItemPhotoModel } from "../models/FbItemPhoto";
import type { RetailListing } from "../retail/types";
import type { ContenedorListingRow, ContenedorMeta } from "./types";

export const CONTENEDOR_META_KEY = "contenedores-uruguay";

/** Days a row stays after the last run that saw it: 3 survives one failed or late daily run. */
export const CONTENEDOR_FRESH_DAYS = 3;

export const {
  countFresh: countFreshContenedores,
  save: saveContenedorListings,
  repairTitles: repairContenedorTitles,
} = listingStore<ContenedorListingRow>(ContenedorListingModel, CONTENEDOR_FRESH_DAYS);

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

export async function saveContenedorMeta(meta: ContenedorMeta): Promise<void> {
  await ContenedorMetaModel.updateOne({ key: CONTENEDOR_META_KEY }, { $set: { ...meta, key: CONTENEDOR_META_KEY } }, { upsert: true });
}
