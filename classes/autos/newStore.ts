// APP DB de los autos 0 km. Las lecturas crudas (`carnewlistings`, privada) las escribe
// sync_autos_new.ts; el catálogo público (`carnewcatalog`) lo arma y publica sync_autos.ts con la
// misma lectura de versión, motor y carrocería que los usados.
import { appConnection } from "../appdb";
import { CarCatalogMetaModel } from "../models/CarCatalogMeta";
import { CarHarvestMetaModel } from "../models/CarHarvestMeta";
import { CarListingModel } from "../models/CarListing";
import { CAR_CATALOG_FRESH_DAYS } from "./project";
import type { PublicCarListing, PublicCarNewCatalogMeta } from "./publicTypes";
import type { KnownCar, NewCarSiteReport } from "./newWeb";
import { harvestMetaRecord, loadHarvestMeta, nativeReady, replaceCatalogRows, upsertListings, type HarvestMetaRecord } from "./store";
import type { CarHarvestResult, RawCarListing, StoredCar } from "./types";

export const CAR_NEW_LISTINGS_COLLECTION = "carnewlistings";
export const CAR_NEW_CATALOG_COLLECTION = "carnewcatalog";
export const CAR_NEW_META_KEY = "uy-cars-new";
/** Lo que nadie vio en este tiempo no vuelve a publicarse: se borra en vez de acumularse. */
const KEEP_DAYS = 60;

/** Guarda la cosecha. No retira nada: publicar exige haber visto el aviso en los últimos días. */
export async function saveNewCarHarvest(harvest: CarHarvestResult): Promise<{ upserted: number; removed: number; meta: HarvestMetaRecord }> {
  const upserted = await upsertListings(harvest.listings, null, CAR_NEW_LISTINGS_COLLECTION);
  const cutoff = new Date(Date.parse(harvest.finishedAt) - KEEP_DAYS * 86_400_000).toISOString();
  const { deletedCount } = await appConnection().collection(CAR_NEW_LISTINGS_COLLECTION).deleteMany({ lastSeen: { $lt: cutoff } });
  const previous = (await loadHarvestMeta(CAR_NEW_META_KEY)) as { lastOkAt?: string | null; failingSince?: string | null } | null;
  const meta = harvestMetaRecord(harvest, previous);
  await CarHarvestMetaModel.updateOne({ key: CAR_NEW_META_KEY }, { $set: { updatedAt: harvest.finishedAt, data: meta } }, { upsert: true });
  return { upserted, removed: deletedCount ?? 0, meta };
}

const CAR_NEW_WEBS_META_KEY = "uy-cars-new-webs";

/** Marca, modelo y combustible de cada aviso guardado de Mercado Libre, usado o nuevo: el diccionario de modelos. */
export async function loadKnownCars(): Promise<KnownCar[]> {
  await nativeReady();
  const projection = Object.fromEntries([["_id", 0], ...["source", "brandId", "brand", "modelId", "model", "fuel"].map(field => [`listing.${field}`, 1])]);
  const read = (name: string): Promise<{ listing: KnownCar }[]> => appConnection().collection(name)
    .find({ "listing.source": "mercadolibre" }, { projection }).toArray() as unknown as Promise<{ listing: KnownCar }[]>;
  const [used, brandNew] = await Promise.all([read(CarListingModel.collection.name), read(CAR_NEW_LISTINGS_COLLECTION)]);
  return [...used, ...brandNew].map(doc => doc.listing);
}

/** Guarda lo leído en las webs de marcas y concesionarias, con el resultado de cada sitio. */
export async function saveNewCarWebs(read: { listings: readonly RawCarListing[]; sites: readonly NewCarSiteReport[] }, at: string): Promise<number> {
  const upserted = await upsertListings(read.listings, null, CAR_NEW_LISTINGS_COLLECTION);
  await CarHarvestMetaModel.updateOne({ key: CAR_NEW_WEBS_META_KEY }, { $set: { updatedAt: at, data: { sites: read.sites } } }, { upsert: true });
  return upserted;
}

/** Los vigentes: vistos en los últimos días y cuya ficha no contestó que el aviso ya no existe. */
export async function loadStoredNewCars(now: Date): Promise<StoredCar[]> {
  await nativeReady();
  const cutoff = new Date(now.getTime() - CAR_CATALOG_FRESH_DAYS * 86_400_000).toISOString();
  const rows = await appConnection().collection(CAR_NEW_LISTINGS_COLLECTION)
    .find({ lastSeen: { $gte: cutoff }, retiredAt: null }, { projection: { _id: 0 } })
    .toArray();
  return rows as unknown as StoredCar[];
}

export async function loadNewCatalogMeta(): Promise<PublicCarNewCatalogMeta | null> {
  const doc = await CarCatalogMetaModel.findOne({ key: CAR_NEW_META_KEY }).lean();
  return (doc?.meta as PublicCarNewCatalogMeta | undefined) ?? null;
}

export async function publishNewCarCatalog(rows: readonly PublicCarListing[], meta: PublicCarNewCatalogMeta): Promise<void> {
  if (!rows.length) throw new Error("refusing to publish an empty 0 km catalog");
  await nativeReady();
  const collection = appConnection().collection(CAR_NEW_CATALOG_COLLECTION);
  await collection.createIndex({ key: 1 }, { unique: true });
  await collection.createIndex({ marketSlug: 1, priceUsd: 1 });
  await collection.createIndex({ priceUsd: 1 });
  await collection.createIndex({ firstSeen: -1 });
  await replaceCatalogRows(CAR_NEW_CATALOG_COLLECTION, rows);
  await CarCatalogMetaModel.updateOne({ key: CAR_NEW_META_KEY }, { $set: { generatedAt: meta.generatedAt, meta } }, { upsert: true });
}
