// La APP DB del directorio de computadoras: lo crudo (privado), las fichas de Facebook (privadas), el
// catálogo, la tabla de piezas y la corrida (públicos).
import { ComputerCatalogModel } from "../models/ComputerCatalog";
import { ComputerComparableModel } from "../models/ComputerComparable";
import { ComputerFbDetailModel } from "../models/ComputerFbDetail";
import { ComputerListingModel } from "../models/ComputerListing";
import { ComputerMetaModel } from "../models/ComputerMeta";
import { ComputerPartModel } from "../models/ComputerPart";
import { ComputerPartOfferModel } from "../models/ComputerPartOffer";
import { COMPUTER_META_ID, type ComparableGroup, type ComputerCatalogRow, type ComputerMeta, type FacebookComputerDetail, type PartOffer, type PartRow, type RawComputerListing } from "./types";

const CHUNK = 500;

async function chunked<T>(items: readonly T[], write: (slice: readonly T[]) => Promise<unknown>): Promise<void> {
  for (let index = 0; index < items.length; index += CHUNK) await write(items.slice(index, index + CHUNK));
}

/** Guarda lo visto en esta corrida: precio, foto y última vista nuevas; la primera vista se conserva. */
export async function saveRawListings(rows: readonly RawComputerListing[]): Promise<void> {
  await chunked(rows, (slice) =>
    ComputerListingModel.bulkWrite(
      slice.map((row) => {
        const { firstSeen, ...rest } = row;
        return { updateOne: { filter: { slug: row.slug }, update: { $set: rest, $setOnInsert: { firstSeen } }, upsert: true } };
      }),
      { ordered: false }
    )
  );
}

/** Los avisos vistos en los últimos `days` días. */
export async function loadRawListings(sinceDay: string): Promise<RawComputerListing[]> {
  return ComputerListingModel.find({ lastSeen: { $gte: sinceDay } }).select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }).lean<RawComputerListing[]>().exec();
}

/** Los avisos guardados con esos slugs: de ellos sale la fila de una vendida. */
export async function loadRawBySlug(slugs: readonly string[]): Promise<RawComputerListing[]> {
  return ComputerListingModel.find({ slug: { $in: [...slugs] } }).select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }).lean<RawComputerListing[]>().exec();
}

/** Lo que tenga más de 60 días sin verse no vuelve a servir para nada (ni como precio usado). */
export async function pruneRawListings(beforeDay: string): Promise<number> {
  const result = await ComputerListingModel.deleteMany({ lastSeen: { $lt: beforeDay } });
  return result.deletedCount ?? 0;
}

export async function loadFacebookDetails(ids: readonly string[]): Promise<Map<string, FacebookComputerDetail>> {
  const out = new Map<string, FacebookComputerDetail>();
  for (let index = 0; index < ids.length; index += 2_000) {
    const rows = await ComputerFbDetailModel.find({ id: { $in: ids.slice(index, index + 2_000) } }).select({ _id: 0, __v: 0 }).lean<FacebookComputerDetail[]>().exec();
    for (const row of rows) out.set(row.id, row);
  }
  return out;
}

export async function saveFacebookDetails(rows: readonly FacebookComputerDetail[]): Promise<void> {
  await chunked(rows, (slice) =>
    ComputerFbDetailModel.bulkWrite(slice.map((row) => ({ updateOne: { filter: { id: row.id }, update: { $set: row }, upsert: true } })), { ordered: false })
  );
}

export async function loadParts(): Promise<PartRow[]> {
  return ComputerPartModel.find({}).select({ _id: 0, __v: 0 }).lean<PartRow[]>().exec();
}

export async function loadMeta<T>(key: string): Promise<T | null> {
  const doc = await ComputerMetaModel.findOne({ key }).lean<{ meta: T }>().exec();
  return doc?.meta ?? null;
}

export async function saveMeta(key: string, meta: unknown, at: string): Promise<void> {
  await ComputerMetaModel.updateOne({ key }, { $set: { key, generatedAt: at, meta } }, { upsert: true });
}

/**
 * Los avisos de Facebook publicados que piden menos que su referencia y todavía no tienen la ficha
 * leída: sin ella no entran a oportunidades, así que su ficha se lee primero.
 */
export async function loadOpportunityCandidates(): Promise<Set<string>> {
  const rows = await ComputerCatalogModel.find({ source: "facebook", detailRead: false, "valuation.verdict": { $in: ["por-debajo", "muy-por-debajo"] } })
    .select({ _id: 0, slug: 1 })
    .lean<Array<{ slug: string }>>()
    .exec();
  return new Set(rows.map((row) => row.slug.replace(/^fb-/, "")));
}

export async function countPublished(): Promise<number> {
  return ComputerCatalogModel.countDocuments({});
}

/**
 * Publica catálogo, piezas, comparables y corrida; lo que ya no está en la corrida sale de cada
 * colección. Los comparables nuevos entran antes que las filas que los nombran y los viejos salen
 * después, para que ningún aviso publicado apunte a una lista que no está.
 */
export async function publish(rows: readonly ComputerCatalogRow[], parts: readonly PartRow[], comparables: readonly ComparableGroup[], meta: ComputerMeta): Promise<void> {
  await chunked(comparables, (slice) => ComputerComparableModel.bulkWrite(slice.map((group) => ({ replaceOne: { filter: { id: group.id }, replacement: group, upsert: true } })), { ordered: false }));
  await chunked(rows, (slice) => ComputerCatalogModel.bulkWrite(slice.map((row) => ({ replaceOne: { filter: { slug: row.slug }, replacement: row, upsert: true } })), { ordered: false }));
  await ComputerCatalogModel.deleteMany({ slug: { $nin: rows.map((row) => row.slug) } });
  await ComputerComparableModel.deleteMany({ id: { $nin: comparables.map((group) => group.id) } });
  await chunked(parts, (slice) => ComputerPartModel.bulkWrite(slice.map((row) => ({ replaceOne: { filter: { slug: row.slug }, replacement: row, upsert: true } })), { ordered: false }));
  await ComputerPartModel.deleteMany({ slug: { $nin: parts.map((row) => row.slug) } });
  await saveMeta(COMPUTER_META_ID, meta, meta.generatedAt);
}

/** Las ofertas nuevas y las usadas de tienda guardadas: las del directorio se rehacen en cada corrida. */
export async function loadPartOffers(): Promise<PartOffer[]> {
  return ComputerPartOfferModel.find({ listing: null }).select({ _id: 0, __v: 0 }).lean<PartOffer[]>().exec();
}

type PublishedPart = Pick<PartOffer, "id" | "role" | "slug" | "slugs" | "label" | "facts" | "priceUsd" | "credible" | "currencyInferred">;

/** Todas las ofertas publicadas, también las del directorio de usadas: lo que identifica al modelo y su precio. */
export async function loadPublishedParts(): Promise<PublishedPart[]> {
  return ComputerPartOfferModel.find({})
    .select({ _id: 0, id: 1, role: 1, slug: 1, slugs: 1, label: 1, facts: 1, priceUsd: 1, credible: 1, currencyInferred: 1 })
    .lean<PublishedPart[]>()
    .exec();
}

/**
 * Reemplaza las ofertas publicadas por las de esta corrida. `beforePrune` guarda los armados nuevos
 * antes de borrar las ofertas viejas: al revés, por unos segundos los armados publicados señalan
 * ofertas que ya no están.
 */
export async function publishPartOffers(offers: readonly PartOffer[], beforePrune: () => Promise<void>): Promise<void> {
  await chunked(offers, (slice) => ComputerPartOfferModel.bulkWrite(slice.map((offer) => ({ replaceOne: { filter: { id: offer.id }, replacement: offer, upsert: true } })), { ordered: false }));
  await beforePrune();
  await ComputerPartOfferModel.deleteMany({ id: { $nin: offers.map((offer) => offer.id) } });
}
