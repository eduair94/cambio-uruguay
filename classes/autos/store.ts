// APP DB boundary of the used-car job. Pure rules first (tested without Mongo), then I/O.
import { appConnection } from "../appdb";
import { CarCareModel } from "../models/CarCare";
import { CarCatalogMetaModel } from "../models/CarCatalogMeta";
import { CarFbCardModel } from "../models/CarFbCard";
import { CarGuideEntryModel } from "../models/CarGuideEntry";
import { CarHarvestMetaModel } from "../models/CarHarvestMeta";
import { CarListingModel } from "../models/CarListing";
import { CarMarketSnapshotModel } from "../models/CarMarketSnapshot";
import { CarOpportunitySnapshotModel } from "../models/CarOpportunitySnapshot";
import { CarReportSnapshotModel } from "../models/CarReportSnapshot";
import { CarAdvisorSnapshotModel } from "../models/CarAdvisorSnapshot";
import { CarResaleSnapshotModel } from "../models/CarResaleSnapshot";
import { CarPartsPriceModel } from "../models/CarPartsPrice";
import { CarPartsReportModel } from "../models/CarPartsReport";
import { CarRiskSnapshotModel } from "../models/CarRiskSnapshot";
import type { CareElectric } from "./care/electric";
import type { CarPhotoVerdict } from "./llm/vision";
import type { CarContactRecord } from "./contacts/build";
import type { BranchSnapshot } from "./contacts/branchContacts";
import type { DealerContactRecord } from "./contacts/dealers";
import type { MlAccountsState } from "./contacts/mlAccounts";
import { guideKey, type CarGuideEntry, type CarGuideTarget } from "./catalog/guide";
import { carKey } from "./enrich";
import { CAR_CATALOG_FRESH_DAYS } from "./project";
import { slugify } from "./normalize";
import { COST_CLAIM_MAX_AGE_DAYS, type CarCostClaim } from "./declaredCosts";
import type { DetailFetchResult } from "./detail";
import type { SaleSpeedObservation } from "./saleSpeed";
import type { CarPartsRecord } from "./repuestos";
import { electricModels } from "./repuestosGrade";
import type { NcapTest } from "./ncap";
import type {
  PublicCarAdvisorSnapshot, PublicCarCatalogMeta, PublicCarListing, PublicCarMarketSnapshot, PublicCarOpportunitySnapshot, PublicCarPartsReport, PublicCarReportSnapshot, PublicCarResaleSnapshot, PublicCarRiskSnapshot,
} from "./publicTypes";
import type { FbCard, FbItem, FbStoredCard } from "./sources/facebook";
import type { CarDetail, CarHarvestResult, CarModelVocabulary, CarPricePoint, CarSellerType, CarSource, CarSourceResult, RawCarListing, StoredCar } from "./types";

export const CAR_CATALOG_COLLECTION = "carcatalog";
const CHUNK = 300;
const MAX_SNAPSHOT_BYTES = 7 * 1024 * 1024;

export function nextPriceHistory(history: readonly CarPricePoint[], listing: RawCarListing): CarPricePoint[] {
  const last = history[history.length - 1];
  if (last && last.price === listing.price && last.currency === listing.currency) return [...history];
  return [...history, { price: listing.price, currency: listing.currency, observedAt: listing.observedAt }].slice(-20);
}

export function sweepUpdate(doc: { missedFullSweeps?: number | null; retiredAt?: string | null }, now: string): { missedFullSweeps: number; retiredAt: string | null } {
  const missed = (doc.missedFullSweeps ?? 0) + 1;
  return { missedFullSweeps: missed, retiredAt: doc.retiredAt ?? (missed >= 2 ? now : null) };
}

export function collapseRefusal(previous: number | null | undefined, next: number, label: string): string | null {
  if (previous && previous > 100 && next < previous * 0.4) {
    return `${label}: ${next} contra ${previous} de la corrida anterior (caída de más de 60 %); se conserva lo publicado`;
  }
  return null;
}

export function mergeVocabularies(previous: readonly CarModelVocabulary[], next: readonly CarModelVocabulary[]): CarModelVocabulary[] {
  const merged = new Map<string, Set<string>>();
  for (const vocabulary of [...previous, ...next]) {
    const key = `${vocabulary.brandId}|${vocabulary.modelId}`;
    const trims = merged.get(key) ?? new Set<string>();
    vocabulary.trims.forEach(trim => trims.add(trim));
    merged.set(key, trims);
  }
  return [...merged]
    .map(([key, trims]) => {
      const [brandId = "", modelId = ""] = key.split("|");
      return { brandId, modelId, trims: [...trims].sort() };
    })
    .sort((a, b) => `${a.brandId}|${a.modelId}`.localeCompare(`${b.brandId}|${b.modelId}`));
}

export interface HarvestMetaRecord {
  mode: "full" | "fast";
  startedAt: string;
  finishedAt: string;
  listings: number;
  requests: number;
  pages: number;
  failedPages: number;
  rejectedCards: number;
  cooldowns: number;
  completeBrands: number;
  gaps: CarHarvestResult["gaps"];
  reportedTotal: number | null;
  note: string | null;
  ok: boolean;
  lastOkAt: string | null;
  failingSince: string | null;
}

export function harvestMetaRecord(harvest: CarHarvestResult, previous: { lastOkAt?: string | null; failingSince?: string | null } | null): HarvestMetaRecord {
  // A fast (`since=today`) sweep can legitimately return zero adverts in the early morning hours,
  // so only full sweeps require at least one listing to be called "ok".
  const ok = harvest.failedPages === 0 && !harvest.note && (harvest.mode === "fast" || harvest.listings.length > 0);
  return {
    mode: harvest.mode,
    startedAt: harvest.startedAt,
    finishedAt: harvest.finishedAt,
    listings: harvest.listings.length,
    requests: harvest.requests,
    pages: harvest.pages,
    failedPages: harvest.failedPages,
    rejectedCards: harvest.rejectedCards,
    // Captures written before the outage retry existed have no counter.
    cooldowns: harvest.cooldowns ?? 0,
    completeBrands: harvest.completeBrands.length,
    gaps: harvest.gaps.slice(0, 50),
    reportedTotal: harvest.reportedTotal,
    note: harvest.note,
    ok,
    lastOkAt: ok ? harvest.finishedAt : previous?.lastOkAt ?? null,
    failingSince: ok ? null : previous?.failingSince ?? harvest.finishedAt,
  };
}

const listingsCollection = () => appConnection().collection(CarListingModel.collection.name);

/**
 * La colección NATIVA de mongoose no encola nada: llamarla antes de que la conexión abra tira
 * "Collection method find is synchronous". Los modelos sí encolan, así que un job que empieza por una
 * consulta nativa —como currency-autos-detail, que arranca leyendo los avisos guardados— se caía en
 * su primera corrida en el VPS. Esperar la conexión acá lo arregla para todos los que vengan.
 */
export async function nativeReady(): Promise<void> {
  // Escrito contra la forma, no contra el tipo: los tests cambian `appConnection` por un doble que
  // sólo tiene `collection`, y esperar la conexión no puede ser motivo para que fallen.
  const connection = appConnection() as { readyState?: number; asPromise?: () => Promise<unknown> };
  if (connection.readyState !== 1 && typeof connection.asPromise === "function") await connection.asPromise();
}

export async function loadStoredCars(now: Date, days = 21): Promise<StoredCar[]> {
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString();
  await nativeReady();
  const rows = await listingsCollection()
    .find({ lastSeen: { $gte: cutoff }, retiredAt: null }, { projection: { _id: 0 } })
    .toArray();
  return rows as unknown as StoredCar[];
}

/** Los avisos guardados con esas claves, retirados incluidos: de ellos sale la fila de un vendido. */
export async function loadCarsByKey(keys: readonly string[]): Promise<StoredCar[]> {
  await nativeReady();
  const rows = await listingsCollection().find({ key: { $in: [...keys] } }, { projection: { _id: 0 }, maxTimeMS: 60_000 }).toArray();
  return rows as unknown as StoredCar[];
}

/**
 * Cuánto duró publicado cada aviso que ya salió del mercado. Va aparte porque `loadStoredCars` filtra
 * `retiredAt: null` —y por eso el informe medía la rotación sobre CERO avisos retirados, o sea que la
 * sección "cuánto tarda en venderse" no se iba a encender nunca—.
 */
export async function loadRetiredCarSpans(now: Date, days = 120): Promise<Array<{ firstSeen: string; retiredAt: string }>> {
  await nativeReady();
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString();
  const rows = await listingsCollection()
    .find({ retiredAt: { $gte: cutoff } }, { projection: { _id: 0, firstSeen: 1, retiredAt: 1 } })
    .toArray();
  return rows
    .filter(row => typeof row.firstSeen === "string" && typeof row.retiredAt === "string")
    .map(row => ({ firstSeen: row.firstSeen as string, retiredAt: row.retiredAt as string }));
}

/**
 * Lo que necesita la velocidad de venta (./saleSpeed.ts): los avisos de Mercado Libre de la ventana,
 * vivos y retirados, con lo mínimo para ubicarlos. Sólo ML: es la única fuente donde un retiro dice
 * algo (Facebook casi no registra retiros y las webs tienen decenas de avisos).
 */
export async function loadSaleSpeedObservations(now: Date, usdUyu: number, days = 120): Promise<SaleSpeedObservation[]> {
  await nativeReady();
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString();
  const rows = await listingsCollection()
    .find(
      { "listing.source": "mercadolibre", firstSeen: { $gte: cutoff } },
      {
        projection: {
          _id: 0, firstSeen: 1, retiredAt: 1, "listing.sellerId": 1, "listing.sellerType": 1, "listing.brand": 1,
          "listing.model": 1, "listing.year": 1, "listing.km": 1, "listing.price": 1, "listing.currency": 1,
        },
      },
    )
    .toArray();
  const out: SaleSpeedObservation[] = [];
  for (const row of rows) {
    const listing = (row.listing ?? {}) as Partial<RawCarListing>;
    const price = Number(listing.price);
    const priceUsd = listing.currency === "UYU" ? price / usdUyu : listing.currency === "USD" ? price : Number.NaN;
    if (typeof row.firstSeen !== "string" || !listing.brand || !listing.model || !Number.isFinite(listing.year) || !(priceUsd > 0)) continue;
    const brandSlug = slugify(listing.brand);
    out.push({
      firstSeen: row.firstSeen,
      retiredAt: typeof row.retiredAt === "string" ? row.retiredAt : null,
      sellerId: listing.sellerId ?? null,
      sellerType: listing.sellerType ?? null,
      marketSlug: `${brandSlug}-${slugify(listing.model)}`,
      brandSlug,
      year: listing.year as number,
      km: typeof listing.km === "number" ? listing.km : null,
      priceUsd,
    });
  }
  return out;
}

/** `collectionName`: la de usados, salvo que quien llama tenga la suya (los 0 km, ./newStore.ts). */
export async function upsertListings(
  listings: readonly RawCarListing[], details: ReadonlyMap<string, CarDetail> | null, collectionName: string = CarListingModel.collection.name,
): Promise<number> {
  await nativeReady();
  const collection = appConnection().collection(collectionName);
  await collection.createIndex({ key: 1 }, { unique: true });
  await collection.createIndex({ lastSeen: 1 });
  let upserted = 0;
  for (let index = 0; index < listings.length; index += CHUNK) {
    const chunk = listings.slice(index, index + CHUNK);
    const existing = new Map(
      (await collection.find({ key: { $in: chunk.map(listing => carKey(listing.id, listing.source)) } }, { projection: { key: 1, priceHistory: 1 } }).toArray())
        .map(doc => [String(doc.key), doc])
    );
    const operations = chunk.map(listing => {
      const key = carKey(listing.id, listing.source);
      const history = nextPriceHistory((existing.get(key)?.priceHistory as CarPricePoint[] | undefined) ?? [], listing);
      const detail = details?.get(key);
      return {
        updateOne: {
          filter: { key },
          update: {
            $set: { listing, lastSeen: listing.observedAt, priceHistory: history, missedFullSweeps: 0, retiredAt: null, ...(detail ? { detail } : {}) },
            $setOnInsert: { key, firstSeen: listing.observedAt, ...(detail ? {} : { detail: null }) },
          },
          upsert: true,
        },
      };
    });
    const result = await collection.bulkWrite(operations, { ordered: false });
    upserted += result.upsertedCount + result.modifiedCount;
  }
  return upserted;
}

async function countMisses(filter: Record<string, unknown>, finishedAt: string): Promise<number> {
  const collection = listingsCollection();
  const missing = await collection.find(filter, { projection: { key: 1, missedFullSweeps: 1, retiredAt: 1 } }).toArray();
  let retired = 0;
  const operations = missing.map(doc => {
    const update = sweepUpdate(doc as { missedFullSweeps?: number; retiredAt?: string | null }, finishedAt);
    if (update.retiredAt) retired++;
    return { updateOne: { filter: { key: doc.key }, update: { $set: update } } };
  });
  for (let index = 0; index < operations.length; index += CHUNK) {
    await collection.bulkWrite(operations.slice(index, index + CHUNK), { ordered: false });
  }
  return retired;
}

export async function saveCarHarvest(harvest: CarHarvestResult): Promise<{ upserted: number; retired: number }> {
  const upserted = await upsertListings(harvest.listings, null);
  let retired = 0;
  if (harvest.mode === "full" && harvest.completeBrands.length) {
    // A lower bound too: a full run only needs to reconsider adverts it could plausibly have seen
    // again, so this doesn't rescan the whole history on every run.
    const missSince = new Date(Date.parse(harvest.startedAt) - 21 * 86_400_000).toISOString();
    retired = await countMisses({
      // Web adverts share ML brand ids: an ML sweep must never retire them.
      "listing.source": "mercadolibre",
      "listing.brandId": { $in: harvest.completeBrands },
      key: { $nin: harvest.listings.map(listing => carKey(listing.id, listing.source)) },
      lastSeen: { $lt: harvest.startedAt, $gte: missSince },
      retiredAt: null,
    }, harvest.finishedAt);
  }
  return { upserted, retired };
}

/** Only this source's adverts, unseen by a COMPLETE read, last seen within 21 days. */
export function sourceRetirementFilter(result: Pick<CarSourceResult, "source" | "startedAt" | "listings">): Record<string, unknown> {
  return {
    "listing.source": result.source,
    key: { $nin: result.listings.map(listing => carKey(listing.id, listing.source)) },
    lastSeen: { $lt: result.startedAt, $gte: new Date(Date.parse(result.startedAt) - 21 * 86_400_000).toISOString() },
    retiredAt: null,
  };
}

export async function saveSourceHarvest(result: CarSourceResult, options: { retireKeys?: readonly string[] } = {}): Promise<{ upserted: number; retired: number }> {
  const upserted = await upsertListings(result.listings, result.details);
  let retired = 0;
  if (result.complete) retired += await countMisses(sourceRetirementFilter(result), result.finishedAt);
  const retireKeys = [...(options.retireKeys ?? [])];
  for (const [key, detail] of result.details) if (!detail.active) retireKeys.push(key);
  if (retireKeys.length) {
    const outcome = await listingsCollection().updateMany({ key: { $in: retireKeys }, retiredAt: null }, { $set: { retiredAt: result.finishedAt } });
    retired += outcome.modifiedCount;
  }
  return { upserted, retired };
}

export interface SourceMetaRecord {
  source: CarSource;
  ok: boolean;
  complete: boolean;
  listings: number;
  requests: number;
  note: string | null;
  startedAt: string;
  finishedAt: string;
  lastOkAt: string | null;
  failingSince: string | null;
}

export function sourceMetaRecord(result: CarSourceResult, previous: { lastOkAt?: string | null; failingSince?: string | null } | null): SourceMetaRecord {
  return {
    source: result.source,
    ok: result.ok,
    complete: result.complete,
    listings: result.listings.length,
    requests: result.requests,
    note: result.note,
    startedAt: result.startedAt,
    finishedAt: result.finishedAt,
    lastOkAt: result.ok ? result.finishedAt : previous?.lastOkAt ?? null,
    failingSince: result.ok ? null : previous?.failingSince ?? result.finishedAt,
  };
}

const sourceMetaKey = (source: CarSource): string => `uy-cars-source-${source}`;

export async function saveSourceMeta(result: CarSourceResult): Promise<SourceMetaRecord> {
  const key = sourceMetaKey(result.source);
  const previous = (await loadHarvestMeta(key)) as { lastOkAt?: string | null; failingSince?: string | null } | null;
  const record = sourceMetaRecord(result, previous);
  await CarHarvestMetaModel.updateOne({ key }, { $set: { updatedAt: result.finishedAt, data: record } }, { upsert: true });
  return record;
}

export async function loadSourceMetas(): Promise<Map<CarSource, { lastOkAt: string | null; ok: boolean }>> {
  const docs = await CarHarvestMetaModel.find({ key: { $regex: "^uy-cars-source-" } }).lean();
  const metas = new Map<CarSource, { lastOkAt: string | null; ok: boolean }>();
  for (const doc of docs) {
    const data = doc.data as Partial<SourceMetaRecord> | undefined;
    if (data?.source) metas.set(data.source, { lastOkAt: data.lastOkAt ?? null, ok: data.ok === true });
  }
  return metas;
}

const fbCollection = () => appConnection().collection(CarFbCardModel.collection.name);

export async function upsertFbCards(cards: readonly FbCard[], observedAt: string): Promise<void> {
  if (!cards.length) return;
  const collection = fbCollection();
  await collection.createIndex({ key: 1 }, { unique: true });
  await collection.createIndex({ lastSeen: 1 });
  for (let index = 0; index < cards.length; index += CHUNK) {
    await collection.bulkWrite(cards.slice(index, index + CHUNK).map(card => ({
      updateOne: {
        filter: { key: `fb-${card.id}` },
        update: { $set: { card, lastSeen: observedAt }, $setOnInsert: { key: `fb-${card.id}`, firstSeen: observedAt, item: null } },
        upsert: true,
      },
    })), { ordered: false });
  }
}

export async function saveFbItems(items: readonly FbItem[]): Promise<void> {
  if (!items.length) return;
  await fbCollection().bulkWrite(items.map(item => ({
    updateOne: { filter: { key: `fb-${item.id}` }, update: { $set: { item, itemMissedAt: null } } },
  })), { ordered: false });
}

/**
 * Item pages opened that did not carry the listing. Without a trace the same card would come back at
 * the head of the queue every run (the Casasweb detail queue jammed that way on 2026-10-09).
 */
export async function saveFbItemMisses(ids: readonly string[], at: string): Promise<void> {
  if (!ids.length) return;
  await fbCollection().bulkWrite(ids.map(id => ({
    updateOne: { filter: { key: `fb-${id}` }, update: { $set: { itemMissedAt: at } } },
  })), { ordered: false });
}

export async function loadFbCards(since: string): Promise<FbStoredCard[]> {
  const docs = await fbCollection().find(
    { $or: [{ lastSeen: { $gte: since } }, { "item.readAt": { $gte: since } }] },
    { projection: { _id: 0 } },
  ).toArray();
  return docs.map(doc => ({
    ...(doc.card as FbCard), lastSeen: String(doc.lastSeen), item: (doc.item as FbItem | null) ?? null,
    itemMissedAt: typeof doc.itemMissedAt === "string" ? doc.itemMissedAt : null,
  }));
}

const FB_WANTED_KEY = "uy-cars-fb-wanted";

export async function loadFbWanted(): Promise<Set<string>> {
  const data = await loadHarvestMeta(FB_WANTED_KEY);
  return new Set(Array.isArray(data?.ids) ? (data!.ids as string[]) : []);
}

export async function saveFbWanted(ids: readonly string[], at: string): Promise<void> {
  await CarHarvestMetaModel.updateOne({ key: FB_WANTED_KEY }, { $set: { updatedAt: at, data: { ids: ids.slice(0, 500) } } }, { upsert: true });
}

/** Los veredictos de fotos, que son privados y viven al lado del aviso. */
export async function saveCarPhotoChecks(checks: ReadonlyMap<string, CarPhotoVerdict>): Promise<void> {
  if (!checks.size) return;
  await nativeReady();
  await listingsCollection().bulkWrite(
    [...checks].map(([key, photoCheck]) => ({ updateOne: { filter: { key }, update: { $set: { photoCheck } } } })),
    { ordered: false },
  );
}

export async function saveCarDetails(
  result: DetailFetchResult, now: string, collectionName: string = CarListingModel.collection.name,
): Promise<void> {
  await nativeReady();
  const operations = [
    ...[...result.details].map(([key, detail]) => ({ updateOne: { filter: { key }, update: { $set: { detail } } } })),
    ...result.gone.map(key => ({ updateOne: { filter: { key }, update: { $set: { retiredAt: now } } } })),
  ];
  if (operations.length) await appConnection().collection(collectionName).bulkWrite(operations, { ordered: false });
}

const VOCABULARY_KEY = "uy-cars-vocabulary";

export async function loadHarvestMeta(key: string): Promise<Record<string, unknown> | null> {
  const doc = await CarHarvestMetaModel.findOne({ key }).lean();
  return (doc?.data as Record<string, unknown> | undefined) ?? null;
}

export async function loadVocabularies(): Promise<CarModelVocabulary[]> {
  const data = await loadHarvestMeta(VOCABULARY_KEY);
  return Array.isArray(data?.vocabularies) ? (data!.vocabularies as CarModelVocabulary[]) : [];
}

export async function saveVocabularies(vocabularies: readonly CarModelVocabulary[], updatedAt: string): Promise<void> {
  await CarHarvestMetaModel.updateOne({ key: VOCABULARY_KEY }, { $set: { updatedAt, data: { vocabularies } } }, { upsert: true });
}

const NCAP_KEY = "uy-cars-ncap";

/** El último listado bueno de Latin NCAP (sync_autos_ncap.ts), o null si nunca se leyó. */
export async function loadNcapSnapshot(): Promise<{ tests: NcapTest[]; readAt: string } | null> {
  const data = await loadHarvestMeta(NCAP_KEY);
  if (!Array.isArray(data?.tests) || typeof data?.readAt !== "string") return null;
  return { tests: data.tests as NcapTest[], readAt: data.readAt };
}

export async function saveNcapSnapshot(tests: readonly NcapTest[], readAt: string): Promise<void> {
  await CarHarvestMetaModel.updateOne({ key: NCAP_KEY }, { $set: { updatedAt: readAt, data: { tests, readAt } } }, { upsert: true });
}

export async function saveHarvestMeta(harvest: CarHarvestResult): Promise<HarvestMetaRecord> {
  const key = harvest.mode === "full" ? "uy-cars-last-full" : "uy-cars-last-fast";
  const previous = (await loadHarvestMeta(key)) as { lastOkAt?: string | null; failingSince?: string | null } | null;
  const record = harvestMetaRecord(harvest, previous);
  await CarHarvestMetaModel.updateOne({ key }, { $set: { updatedAt: harvest.finishedAt, data: record } }, { upsert: true });
  await CarHarvestMetaModel.updateOne({ key: "uy-cars" }, { $set: { updatedAt: harvest.finishedAt, data: record } }, { upsert: true });
  return record;
}

/** Batería y autonomía registradas en URSEA, por modelo: las escribe sync_autos_care.ts. */
export async function loadCareElectric(): Promise<Map<string, CareElectric>> {
  const docs = await CarCareModel.find({ electric: { $ne: null } }).select({ _id: 0, marketSlug: 1, electric: 1 }).lean();
  return new Map(docs.flatMap(doc => (doc.electric ? [[doc.marketSlug, doc.electric] as const] : [])));
}

/** Los modelos publicados, usados o 0 km, que son sobre todo eléctricos. */
export async function loadElectricModels(): Promise<Set<string>> {
  await nativeReady();
  const read = (name: string): Promise<{ marketSlug?: string; fuel?: string }[]> => appConnection().collection(name)
    .find({ fuel: { $ne: null } }, { projection: { _id: 0, marketSlug: 1, fuel: 1 } }).toArray() as unknown as Promise<{ marketSlug?: string; fuel?: string }[]>;
  return electricModels((await Promise.all([read(CAR_CATALOG_COLLECTION), read("carnewcatalog")])).flat());
}

export async function loadCatalogMeta(): Promise<PublicCarCatalogMeta | null> {
  const doc = await CarCatalogMetaModel.findOne({ key: "uy-cars" }).lean();
  return (doc?.meta as PublicCarCatalogMeta | undefined) ?? null;
}

// A separate doc, never a nested field on "uy-cars": saveHarvestMeta() replaces that doc's whole
// `data` wholesale on every successful harvest, which would silently wipe a recorded refusal.
export async function saveRefusal(reason: string | null, at: string): Promise<void> {
  await CarHarvestMetaModel.updateOne({ key: "uy-cars-publish" }, { $set: { updatedAt: at, data: { reason, at } } }, { upsert: true });
}

/** La colección pasa a tener exactamente estas filas: reemplaza las que siguen y borra las que no. */
export async function replaceCatalogRows(collectionName: string, rows: readonly PublicCarListing[]): Promise<void> {
  const collection = appConnection().collection(collectionName);
  for (let index = 0; index < rows.length; index += CHUNK) {
    await collection.bulkWrite(rows.slice(index, index + CHUNK).map(row => ({
      replaceOne: { filter: { key: row.key }, replacement: row, upsert: true },
    })), { ordered: false });
  }
  await collection.deleteMany({ key: { $nin: rows.map(row => row.key) } });
}

/** Las claves que un catálogo público tiene hoy. */
export async function publishedCarKeys(collectionName: string): Promise<string[]> {
  await nativeReady();
  const rows = await appConnection().collection(collectionName).find({}, { projection: { _id: 0, key: 1 } }).toArray();
  return rows.map(row => String(row.key));
}

export async function publishCarCatalog(rows: readonly PublicCarListing[], meta: PublicCarCatalogMeta): Promise<void> {
  if (!rows.length) throw new Error("refusing to publish an empty car catalog");
  const collection = appConnection().collection(CAR_CATALOG_COLLECTION);
  await collection.createIndex({ key: 1 }, { unique: true });
  await collection.createIndex({ marketSlug: 1, year: -1 });
  await collection.createIndex({ brandSlug: 1, lastSeen: -1 });
  await collection.createIndex({ lastSeen: -1, firstSeen: -1 });
  await collection.createIndex({ priceUsd: 1 });
  await collection.createIndex({ source: 1, lastSeen: -1 });
  // "Menor consumo" sorts the whole catalogue by litres per 100 km.
  await collection.createIndex({ "fuelEconomy.litersPer100Km": 1 });
  await collection.createIndex({ "body.type": 1, priceUsd: 1 });
  // "Menor costo de tenerlo" con lo que el directorio trae puesto, y "Menor patente".
  await collection.createIndex({ "ownership.monthly.soa12": 1 });
  await collection.createIndex({ "ownership.patente.annualUyu": 1 });
  // "Repuestos más fáciles de conseguir" y "Repuestos más baratos" (app/utils/cars.ts).
  await collection.createIndex({ "parts.easeRank": -1, "parts.costIndex": 1 });
  await collection.createIndex({ "parts.costIndex": 1 });
  // "Mejor puntuados por sus dueños".
  await collection.createIndex({ "review.score": -1, "review.people": -1 });
  await replaceCatalogRows(CAR_CATALOG_COLLECTION, rows);
  await CarCatalogMetaModel.updateOne({ key: "uy-cars" }, { $set: { generatedAt: meta.generatedAt, meta } }, { upsert: true });
}

export async function publishCarMarkets(snapshots: readonly PublicCarMarketSnapshot[]): Promise<void> {
  if (!snapshots.length) throw new Error("refusing to publish an empty car market snapshot list");
  const collection = appConnection().collection(CarMarketSnapshotModel.collection.name);
  await collection.createIndex({ key: 1 }, { unique: true });
  for (let index = 0; index < snapshots.length; index += CHUNK) {
    await collection.bulkWrite(snapshots.slice(index, index + CHUNK).map(snapshot => ({
      replaceOne: { filter: { key: snapshot.slug }, replacement: { key: snapshot.slug, generatedAt: snapshot.generatedAt, snapshot }, upsert: true },
    })), { ordered: false });
  }
  await collection.deleteMany({ key: { $nin: snapshots.map(snapshot => snapshot.slug) } });
}

export async function loadOpportunityStats(): Promise<PublicCarOpportunitySnapshot["stats"] | null> {
  const doc = await CarOpportunitySnapshotModel.findOne({ key: "used" }).lean();
  return (doc?.snapshot as PublicCarOpportunitySnapshot | undefined)?.stats ?? null;
}

/** El informe del mercado: agregados, sin una sola fila de aviso adentro. */
export async function saveCarReportSnapshot(snapshot: PublicCarReportSnapshot): Promise<void> {
  await CarReportSnapshotModel.updateOne(
    { key: "used" },
    { $set: { generatedAt: snapshot.generatedAt, snapshot } },
    { upsert: true },
  );
}

/** El tablero de precios con motivo. Se poda igual que el de oportunidades si no entra. */
export async function saveCarRiskSnapshot(snapshot: PublicCarRiskSnapshot): Promise<void> {
  let bounded = snapshot;
  while (Buffer.byteLength(JSON.stringify(bounded)) > MAX_SNAPSHOT_BYTES && bounded.items.length) {
    bounded = { ...bounded, items: bounded.items.slice(0, Math.floor(bounded.items.length * 0.8)) };
  }
  await CarRiskSnapshotModel.updateOne({ key: "used" }, { $set: { generatedAt: bounded.generatedAt, snapshot: bounded } }, { upsert: true });
}

export async function saveCarOpportunitySnapshot(snapshot: PublicCarOpportunitySnapshot): Promise<void> {
  let bounded = snapshot;
  while (Buffer.byteLength(JSON.stringify(bounded)) > MAX_SNAPSHOT_BYTES && bounded.items.length) {
    bounded = { ...bounded, items: bounded.items.slice(0, Math.floor(bounded.items.length * 0.8)) };
  }
  await CarOpportunitySnapshotModel.updateOne({ key: "used" }, { $set: { generatedAt: bounded.generatedAt, snapshot: bounded } }, { upsert: true });
}

export const CAR_CONTACTS_COLLECTION = "carcontacts";
export const CAR_CONTACT_OPTOUTS_COLLECTION = "carcontactoptouts";
const BRANCHES_KEY = "uy-cars-ml-branches";

export async function loadBranchSnapshots(): Promise<BranchSnapshot[]> {
  const data = await loadHarvestMeta(BRANCHES_KEY);
  return Array.isArray(data?.snapshots) ? data.snapshots : [];
}

export async function saveBranchSnapshots(snapshots: BranchSnapshot[], updatedAt: string): Promise<void> {
  await CarHarvestMetaModel.updateOne({ key: BRANCHES_KEY }, { $set: { updatedAt, data: { snapshots } } }, { upsert: true });
}

const dealerContactKey = (source: CarSource): string => `uy-cars-dealer-contact-${source}`;

/**
 * La base de teléfonos se reescribe ENTERA con cada catálogo publicado: lo que salió del catálogo
 * (vendido, retirado, no visto en 4 días) se borra acá, así la base nunca guarda el número de un
 * aviso que ya no existe. Ver classes/autos/contacts/build.ts. `keep`: los avisos de un catálogo que
 * esta corrida no reescribió (./publishedCarKeys): siguen publicados, así que su número también. `null`
 * si no se pudieron leer: esta vez no se borra ninguno.
 */
export async function publishCarContacts(records: readonly CarContactRecord[], updatedAt: string, keep: readonly string[] | null = []): Promise<{ written: number; removed: number }> {
  await nativeReady();
  const collection = appConnection().collection(CAR_CONTACTS_COLLECTION);
  await collection.createIndex({ key: 1 }, { unique: true });
  for (let index = 0; index < records.length; index += CHUNK) {
    await collection.bulkWrite(records.slice(index, index + CHUNK).map(record => ({
      replaceOne: { filter: { key: record.key }, replacement: { ...record, updatedAt }, upsert: true },
    })), { ordered: false });
  }
  if (!keep) return { written: records.length, removed: 0 };
  const removed = await collection.deleteMany({ key: { $nin: [...records.map(record => record.key), ...keep] } });
  return { written: records.length, removed: removed.deletedCount ?? 0 };
}

/** Los hashes de los números cuya baja se pidió desde la ficha (los escribe la app). */
export async function loadContactOptOuts(): Promise<Set<string>> {
  await nativeReady();
  const rows = await appConnection().collection(CAR_CONTACT_OPTOUTS_COLLECTION).find({}, { projection: { _id: 1 } }).toArray();
  return new Set(rows.map(row => String(row._id)));
}

export async function loadDealerContacts(): Promise<Map<CarSource, DealerContactRecord>> {  const docs = await CarHarvestMetaModel.find({ key: { $regex: "^uy-cars-dealer-contact-" } }).lean();
  const records = new Map<CarSource, DealerContactRecord>();
  for (const doc of docs) {
    const data = doc.data as unknown as DealerContactRecord | undefined;
    if (data?.source && Array.isArray(data.phones)) records.set(data.source, data);
  }
  return records;
}

export async function saveDealerContacts(records: readonly DealerContactRecord[]): Promise<void> {
  for (const record of records) {
    await CarHarvestMetaModel.updateOne(
      { key: dealerContactKey(record.source) },
      { $set: { updatedAt: record.lastAttemptAt, data: record } },
      { upsert: true },
    );
  }
}

// Teléfonos revelados con la sesión de Mercado Libre (classes/autos/contacts/mlSession.ts). Viven en
// su propia colección y `sync_autos` los mezcla al publicar: así ni el catálogo pisa lo revelado ni el
// job de contactos pisa el catálogo. Se poda lo que ya no está publicado.
export const CAR_CONTACT_ML_COLLECTION = "carcontactml";
const ML_CONTACTS_HEALTH_KEY = "uy-cars-ml-contacts";

export interface MlContactsHealth {
  lastAttemptAt: string | null;
  note: string | null;
  failingSince: string | null;
  quotaAt: string | null;
  sessionInvalidAt: string | null;
}

const mlContactCollection = () => appConnection().collection(CAR_CONTACT_ML_COLLECTION);

export async function loadMlContacts(): Promise<CarContactRecord[]> {
  await nativeReady();
  return (await mlContactCollection().find({}, { projection: { _id: 0 } }).toArray()) as unknown as CarContactRecord[];
}

/** Las claves publicadas hoy: lo revelado que ya no está en el catálogo se poda. */
export async function loadCatalogKeys(): Promise<string[]> {
  await nativeReady();
  const rows = await appConnection()
    .collection(CAR_CATALOG_COLLECTION)
    .find({}, { projection: { _id: 0, key: 1 } })
    .toArray();
  return rows.map(row => String(row.key));
}

export async function saveMlContact(record: CarContactRecord, updatedAt: string): Promise<void> {
  await nativeReady();
  await mlContactCollection().updateOne({ key: record.key }, { $set: { ...record, updatedAt } }, { upsert: true });
}

export async function pruneMlContacts(keys: readonly string[]): Promise<number> {
  await nativeReady();
  const removed = await mlContactCollection().deleteMany({ key: { $nin: [...keys] } });
  return removed.deletedCount ?? 0;
}

export interface MlContactTarget {
  key: string;
  permalink: string;
  sellerType: CarSellerType | null;
}

const pendingMlContact = () => ({
  source: "mercadolibre", hasContact: { $ne: true }, retiredAt: null,
  lastSeen: { $gte: new Date(Date.now() - CAR_CATALOG_FRESH_DAYS * 86_400_000).toISOString() },
});

/** Una redirección a otro auto nunca habilita gastar el cupo del aviso original. */
export function sameMlCar(key: string, url: string): boolean {
  const id = /^https:\/\/auto\.mercadolibre\.com\.uy\/MLU-(\d+)(?:[-/?#]|$)/.exec(url)?.[1];
  return !!id && key === "ml-MLU" + id;
}

/** Una republicación o una corrida simultánea puede resolver el aviso mientras espera en la cola. */
export async function mlContactStillPending(target: MlContactTarget, freshSince: string): Promise<boolean> {
  await nativeReady();
  const options = { projection: { _id: 0, key: 1 }, maxTimeMS: 3_000 };
  const [pending, saved] = await Promise.all([
    appConnection().collection(CAR_CATALOG_COLLECTION).findOne(
      { ...pendingMlContact(), key: target.key, permalink: target.permalink }, options),
    mlContactCollection().findOne({ key: target.key, observedAt: { $gte: freshSince } }, options),
  ]);
  return !!pending && !saved;
}

/**
 * A quién se le revela el número: avisos de Mercado Libre publicados que todavía no lo tienen, los
 * particulares primero (son la venta que no está en ninguna automotora) y el resto por novedad. Lo ya
 * revelado y fresco no se repite: cada revelación gasta cupo diario de la cuenta.
 */
export async function loadMlContactTargets(limit: number, skip: ReadonlySet<string>): Promise<MlContactTarget[]> {
  await nativeReady();
  const rows = await appConnection()
    .collection(CAR_CATALOG_COLLECTION)
    .find(
      pendingMlContact(),
      { projection: { _id: 0, key: 1, permalink: 1, sellerType: 1, firstSeen: 1 } },
    )
    .sort({ firstSeen: -1 })
    .limit(Math.max(limit * 5, limit))
    .toArray() as unknown as Array<MlContactTarget & { firstSeen?: string }>;
  return rows
    .filter(row => row.key && sameMlCar(row.key, row.permalink) && !skip.has(row.key))
    .sort((a, b) => Number(b.sellerType === "private") - Number(a.sellerType === "private"))
    .slice(0, limit)
    .map(row => ({ key: row.key, permalink: row.permalink, sellerType: row.sellerType ?? null }));
}

export async function loadMlContactsHealth(): Promise<MlContactsHealth> {
  const doc = await CarHarvestMetaModel.findOne({ key: ML_CONTACTS_HEALTH_KEY }).lean();
  const data = (doc?.data ?? {}) as Partial<MlContactsHealth>;
  return {
    lastAttemptAt: data.lastAttemptAt ?? null,
    note: data.note ?? null,
    failingSince: data.failingSince ?? null,
    quotaAt: data.quotaAt ?? null,
    sessionInvalidAt: data.sessionInvalidAt ?? null,
  };
}

export async function saveMlContactsHealth(patch: Partial<MlContactsHealth>, now: string): Promise<void> {
  const current = await loadMlContactsHealth();
  await CarHarvestMetaModel.updateOne(
    { key: ML_CONTACTS_HEALTH_KEY },
    { $set: { updatedAt: now, data: { ...current, ...patch } } },
    { upsert: true },
  );
}

// El estado de cada cuenta de Mercado Libre y de cada vertical (classes/autos/contacts/mlAccounts.ts).
const ML_ACCOUNTS_STATE_KEY = "uy-ml-contacts-accounts";

export async function loadMlAccountsState(): Promise<MlAccountsState> {
  const doc = await CarHarvestMetaModel.findOne({ key: ML_ACCOUNTS_STATE_KEY }).lean();
  const data = (doc?.data ?? {}) as Partial<MlAccountsState>;
  // Sin importar mlAccounts.ts en valor: arrastraría puppeteer a todos los jobs que leen esta tienda.
  return {
    accounts: { ...(data.accounts ?? {}) },
    verticals: {
      cars: { lastOkAt: data.verticals?.cars?.lastOkAt ?? null },
      properties: { lastOkAt: data.verticals?.properties?.lastOkAt ?? null },
    },
  };
}

export async function saveMlAccountsState(state: MlAccountsState, now: string): Promise<void> {
  await CarHarvestMetaModel.updateOne(
    { key: ML_ACCOUNTS_STATE_KEY },
    { $set: { updatedAt: now, data: state } },
    { upsert: true },
  );
}

const guideCollection = () => appConnection().collection(CarGuideEntryModel.collection.name);
export async function loadGuideEntries(): Promise<Map<string, CarGuideEntry>> {
  const rows = (await guideCollection().find({}, { projection: { _id: 0 } }).toArray()) as unknown as CarGuideEntry[];
  return new Map(rows.map(row => [row.key, row]));
}

export async function saveGuideEntries(entries: readonly CarGuideEntry[]): Promise<void> {
  if (!entries.length) return;
  const collection = guideCollection();
  await collection.createIndex({ key: 1 }, { unique: true });
  for (let index = 0; index < entries.length; index += CHUNK) {
    await collection.bulkWrite(entries.slice(index, index + CHUNK).map(entry => ({
      replaceOne: { filter: { key: entry.key }, replacement: { ...entry }, upsert: true },
    })), { ordered: false });
  }
}

/** The model-years the directory holds right now (any source), with how many adverts each has. */
export async function loadGuideTargets(now: Date, days = 21): Promise<CarGuideTarget[]> {
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString();
  // Through the model, not the native collection: this is the first query of the guide job, and the
  // native aggregate() throws when the connection is not open yet (mongoose buffers only model calls).
  const rows = await CarListingModel.aggregate<{ _id: { brand: string; model: string; year: number }; count: number }>([
    { $match: { lastSeen: { $gte: cutoff }, retiredAt: null } },
    { $group: { _id: { brand: "$listing.brand", model: "$listing.model", year: "$listing.year" }, count: { $sum: 1 } } },
  ]);
  const targets = new Map<string, CarGuideTarget>();
  for (const row of rows) {
    const brandSlug = slugify(String(row._id.brand || ""));
    const modelSlug = slugify(String(row._id.model || ""));
    const year = Number(row._id.year);
    if (!brandSlug || !modelSlug || !Number.isInteger(year)) continue;
    const key = guideKey(brandSlug, modelSlug, year);
    const target = targets.get(key) ?? { brandSlug, modelSlug, year, listings: 0 };
    target.listings += row.count;
    targets.set(key, target);
  }
  return [...targets.values()];
}

export const CAR_COST_CLAIMS_COLLECTION = "carcostclaims";

/**
 * Lo que los avisos declaran de patente y seguro (classes/autos/declaredCosts.ts). Es privada y
 * sobrevive al aviso: con los vigentes solos, la patente de un modelo se perdería al venderse.
 */
export async function saveCostClaims(claims: readonly CarCostClaim[]): Promise<void> {
  if (!claims.length) return;
  await nativeReady();
  const collection = appConnection().collection(CAR_COST_CLAIMS_COLLECTION);
  await collection.createIndex({ key: 1 }, { unique: true });
  await collection.createIndex({ readAt: 1 });
  for (let index = 0; index < claims.length; index += CHUNK) {
    await collection.bulkWrite(claims.slice(index, index + CHUNK).map(claim => ({
      replaceOne: { filter: { key: claim.key }, replacement: { ...claim }, upsert: true },
    })), { ordered: false });
  }
}

const COST_READER_KEY = "uy-cars-cost-claims";

/** Con qué lector se terminó de releer a los avisos retirados. Una relectura cortada no lo escribe y se repite. */
export async function loadCostReader(): Promise<number | null> {
  const reader = (await loadHarvestMeta(COST_READER_KEY))?.insuranceReader;
  return typeof reader === "number" ? reader : null;
}

export async function saveCostReader(insuranceReader: number, at: string): Promise<void> {
  await CarHarvestMetaModel.updateOne({ key: COST_READER_KEY }, { $set: { updatedAt: at, data: { insuranceReader } } }, { upsert: true });
}

export async function loadCostClaims(now: Date): Promise<CarCostClaim[]> {
  await nativeReady();
  const cutoff = new Date(now.getTime() - COST_CLAIM_MAX_AGE_DAYS * 86_400_000).toISOString();
  return (await appConnection().collection(CAR_COST_CLAIMS_COLLECTION)
    .find({ readAt: { $gte: cutoff } }, { projection: { _id: 0 } }).toArray()) as unknown as CarCostClaim[];
}

/**
 * Los avisos que `loadStoredCars` ya no trae y cuya descripción menciona patente o seguro. Sólo la pide
 * la primera corrida con la colección vacía o con un lector de seguro nuevo: recorre todo `carlistings`.
 */
export async function loadPastCarsWithCosts(now: Date, days = 21): Promise<StoredCar[]> {
  await nativeReady();
  const cutoff = new Date(now.getTime() - days * 86_400_000).toISOString();
  const rows = await listingsCollection()
    .find(
      { $or: [{ retiredAt: { $ne: null } }, { lastSeen: { $lt: cutoff } }], "detail.description": { $regex: "patente|seguro", $options: "i" } },
      { projection: { _id: 0, key: 1, listing: 1, firstSeen: 1, lastSeen: 1, priceHistory: 1, "detail.description": 1, "detail.readAt": 1 } },
    )
    .toArray();
  return rows as unknown as StoredCar[];
}

/** El asesor de compra (/que-auto-comprar-uruguay): una tabla por modelo, sin una sola fila de aviso. */
export async function saveCarAdvisorSnapshot(snapshot: PublicCarAdvisorSnapshot): Promise<void> {
  await CarAdvisorSnapshotModel.updateOne(
    { key: "used" },
    { $set: { generatedAt: snapshot.generatedAt, snapshot } },
    { upsert: true },
  );
}

/** Qué auto conviene para revender (/mejores-autos-para-revender-uruguay): agregados, sin avisos. */
export async function saveCarResaleSnapshot(snapshot: PublicCarResaleSnapshot): Promise<void> {
  await CarResaleSnapshotModel.updateOne(
    { key: "used" },
    { $set: { generatedAt: snapshot.generatedAt, snapshot } },
    { upsert: true },
  );
}

const partsCollection = () => appConnection().collection(CarPartsPriceModel.collection.name);

/** Los precios de repuestos por modelo (privados): el asesor publica sólo el índice que sale de acá. */
export async function loadCarPartsRecords(): Promise<CarPartsRecord[]> {
  await nativeReady();
  return (await partsCollection().find({}, { projection: { _id: 0 } }).toArray()) as unknown as CarPartsRecord[];
}

/**
 * Los informes públicos de repuestos (APP DB `carpartsreports`, un documento por modelo, lo lee la ficha).
 * Borra los modelos que ya no se califican, salvo que la lista nueva haya caído más de 40 % contra la
 * guardada: una corrida flaca (relevamiento a medias) no vacía la ficha de los modelos que no leyó.
 */
export async function saveCarPartsReports(reports: readonly PublicCarPartsReport[]): Promise<{ written: number; removed: number }> {
  if (!reports.length) return { written: 0, removed: 0 };
  await nativeReady();
  const collection = appConnection().collection(CarPartsReportModel.collection.name);
  await collection.createIndex({ marketSlug: 1 }, { unique: true });
  const stored = await collection.countDocuments({});
  for (let index = 0; index < reports.length; index += CHUNK) {
    await collection.bulkWrite(reports.slice(index, index + CHUNK).map(report => ({
      replaceOne: { filter: { marketSlug: report.marketSlug }, replacement: { ...report }, upsert: true },
    })), { ordered: false });
  }
  if (reports.length < stored * 0.6) return { written: reports.length, removed: 0 };
  const removed = await collection.deleteMany({ marketSlug: { $nin: reports.map(report => report.marketSlug) } });
  return { written: reports.length, removed: removed.deletedCount ?? 0 };
}

export async function saveCarPartsRecords(records: readonly CarPartsRecord[]): Promise<void> {
  if (!records.length) return;
  await nativeReady();
  const collection = partsCollection();
  await collection.createIndex({ marketSlug: 1 }, { unique: true });
  for (let index = 0; index < records.length; index += CHUNK) {
    await collection.bulkWrite(records.slice(index, index + CHUNK).map(record => ({
      replaceOne: { filter: { marketSlug: record.marketSlug }, replacement: { ...record }, upsert: true },
    })), { ordered: false });
  }
}
