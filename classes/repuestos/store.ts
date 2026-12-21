// La persistencia de /repuestos-de-autos-uruguay en la APP DB. Son ~45.000 filas que casi nunca cambian:
// cada tramo lee primero los hashes que ya hay (por índice) y reescribe sólo la fila cuyo contenido
// cambió; a las demás se les corre la fecha en un solo updateMany.
import { appConnection } from "../appdb";
import type { RawCarListing } from "../autos/types";
import { CarPartListingModel } from "../models/CarPartListing";
import { CarPartMetaModel } from "../models/CarPartMeta";
import type { VehicleCard, VehicleListing } from "./sources/vehicles";
import type { CarPartListing, PartSource, PartSourceRun } from "./types";

/**
 * Días que una fila se publica sin volver a verse. Gil se recorre por tramos (una vuelta son ~4 días) y
 * Mercado Libre también (~2); las tiendas se leen enteras cada día. Facebook cuenta desde la última vez que
 * la búsqueda lo mostró: desde los dos días, `currency-fb-photos` abre la ficha y dice si se vendió.
 */
export const PART_FRESH_DAYS: Readonly<Record<PartSource, number>> = { gil: 8, mercadolibre: 5, aler: 4, diego: 4, facebook: 10 };
const KEEP_DAYS = 45;
const CHUNK = 1_000;

const plusDays = (iso: string, days: number): string => new Date(Date.parse(iso) + days * 86_400_000).toISOString();

export interface PartWrites {
  changed: CarPartListing[];
  /** Filas idénticas a la guardada: sólo se les corre la fecha. */
  unchanged: string[];
}

export function planPartWrites(stored: ReadonlyMap<string, string>, rows: readonly CarPartListing[]): PartWrites {
  // Una fuente puede traer dos veces el mismo aviso (el listado se corre mientras se lee): vale el último.
  const byId = new Map(rows.map(row => [row.listingId, row] as const));
  const changed: CarPartListing[] = [];
  const unchanged: string[] = [];
  for (const row of byId.values()) {
    if (stored.get(row.listingId) === row.contentHash) unchanged.push(row.listingId);
    else changed.push(row);
  }
  return { changed, unchanged };
}

/** 1 o 0, para que la lista muestre antes lo que dice cuánto cuesta y el orden salga de un índice. */
const hasPrice = (row: Pick<CarPartListing, "priceUyu">): 0 | 1 => ((row.priceUyu ?? 0) > 0 ? 1 : 0);

/** Guardar una fila le saca la marca de vendida: si llegó hasta acá, su fuente la sigue ofreciendo. */
export function partUpsert(row: CarPartListing, now: string, seenAt: string = now) {
  return {
    updateOne: {
      filter: { listingId: row.listingId },
      update: {
        $set: { ...row, priced: hasPrice(row), lastSeen: seenAt, freshUntil: plusDays(seenAt, PART_FRESH_DAYS[row.source]) },
        $setOnInsert: { firstSeen: now },
        $unset: { unavailable: "" as const },
      },
      upsert: true,
    },
  };
}

export async function ensurePartIndexes(): Promise<void> {
  await CarPartListingModel.createIndexes();
  await CarPartMetaModel.createIndexes();
}

/** Las filas guardadas antes de que existiera `priced`: una fila que no cambia no se reescribe, así que se completan acá. */
export async function fillMissingPriced(): Promise<number> {
  const priced = await CarPartListingModel.updateMany({ priced: { $exists: false }, priceUyu: { $gt: 0 } }, { $set: { priced: 1 } });
  const rest = await CarPartListingModel.updateMany({ priced: { $exists: false } }, { $set: { priced: 0 } });
  return priced.modifiedCount + rest.modifiedCount;
}

/**
 * `seenAt` (por `listingId`): los avisos que otra corrida vio antes que ésta. Conservan esa fecha, para que
 * volver a publicarlos cada día no los haga pasar por recién vistos.
 */
export async function saveParts(rows: readonly CarPartListing[], now: string, seenAt: ReadonlyMap<string, string> = new Map()): Promise<{ changed: number; unchanged: number }> {
  let changedTotal = 0;
  let unchangedTotal = 0;
  for (let index = 0; index < rows.length; index += CHUNK) {
    const chunk = rows.slice(index, index + CHUNK);
    const stored = await CarPartListingModel
      .find({ listingId: { $in: chunk.map(row => row.listingId) } }, { _id: 0, listingId: 1, contentHash: 1 }).lean();
    const { changed, unchanged } = planPartWrites(new Map(stored.map(row => [row.listingId, row.contentHash])), chunk);
    const dated = seenAt.size ? chunk.filter(row => seenAt.has(row.listingId)) : [];
    const writes = [...new Map([...changed, ...dated].map(row => [row.listingId, row] as const)).values()];
    if (writes.length) await CarPartListingModel.bulkWrite(writes.map(row => partUpsert(row, now, seenAt.get(row.listingId))), { ordered: false });
    // Un tramo es de una sola fuente, así que la frescura es la misma para todas sus filas.
    if (unchanged.length) {
      await CarPartListingModel.updateMany(
        { listingId: { $in: unchanged } },
        { $set: { lastSeen: now, freshUntil: plusDays(now, PART_FRESH_DAYS[chunk[0]!.source]) } },
      );
    }
    changedTotal += changed.length;
    unchangedTotal += unchanged.length;
  }
  return { changed: changedTotal, unchanged: unchangedTotal };
}

export async function pruneParts(now: string): Promise<number> {
  const result = await CarPartListingModel.deleteMany({ freshUntil: { $lt: plusDays(now, -KEEP_DAYS) } });
  return result.deletedCount ?? 0;
}

export interface PartsState {
  /** Nunca hubo una corrida: la primera recorre Autopartes Gil entero. */
  isNew: boolean;
  gilNextPage: number;
  mlCursor: string | null;
}

export async function loadPartsState(): Promise<PartsState> {
  const doc = await CarPartMetaModel.findOne({ docId: "state" }).lean();
  const data = (doc?.data ?? {}) as Partial<PartsState>;
  return { isNew: !doc, gilNextPage: Number(data.gilNextPage) > 0 ? Number(data.gilNextPage) : 1, mlCursor: typeof data.mlCursor === "string" ? data.mlCursor : null };
}

/** Campo por campo: las fuentes corren a la vez y ninguna puede pisar por dónde iba la otra. */
export async function savePartsState(patch: Partial<Omit<PartsState, "isNew">>, now: string): Promise<void> {
  const set = Object.fromEntries(Object.entries(patch).map(([field, value]) => [`data.${field}`, value]));
  await CarPartMetaModel.updateOne({ docId: "state" }, { $set: { generatedAt: now, ...set } }, { upsert: true });
}

export interface PartsPublicMeta {
  usdUyu: number;
  total: number;
  sources: Array<{ slug: string; count: number }>;
  kinds: Array<{ slug: string; count: number }>;
  conditions: Array<{ slug: string; count: number }>;
  systems: Array<{ slug: string; count: number }>;
  pieces: Array<{ slug: string; count: number }>;
  brands: Array<{ slug: string; name: string; count: number }>;
  models: Array<{ slug: string; brandSlug: string; count: number }>;
  runs: PartSourceRun[];
}

type RunRecord = PartSourceRun & { at: string };

export async function publishPartsMeta(runs: readonly PartSourceRun[], usdUyu: number, now: string): Promise<PartsPublicMeta> {
  const fresh = { $match: { freshUntil: { $gte: now }, unavailable: null } };
  const pieces = { $match: { ...fresh.$match, kind: "pieza" } };
  const count = async (field: string, match: object = pieces) => {
    const rows = await CarPartListingModel.aggregate<{ _id: string | null; count: number }>([
      match as typeof fresh, { $group: { _id: `$${field}`, count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } },
    ]);
    return rows.flatMap(row => (row._id ? [{ slug: row._id, count: row.count }] : []));
  };
  const previous = await CarPartMetaModel.findOne({ docId: "public" }).lean();
  // Una fuente que esta corrida no leyó (el puente estaba ocupado) conserva lo que dijo la anterior.
  const kept = new Map(((previous?.data?.runs as RunRecord[] | undefined) ?? []).map(run => [run.source, run] as const));
  for (const run of runs) kept.set(run.source, { ...run, at: now });
  const [sources, kinds, conditions, systems, pieceCounts, brands, models] = [
    await count("source", fresh), await count("kind", fresh), await count("condition"), await count("system"), await count("piece"),
    await CarPartListingModel.aggregate<{ _id: string; name: string; count: number }>([
      pieces, { $group: { _id: "$brandSlug", name: { $first: "$brand" }, count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } },
    ]),
    await CarPartListingModel.aggregate<{ _id: { slug: string; brandSlug: string }; count: number }>([
      pieces, { $unwind: "$modelSlugs" }, { $group: { _id: { slug: "$modelSlugs", brandSlug: "$brandSlug" }, count: { $sum: 1 } } }, { $sort: { count: -1, _id: 1 } },
    ]),
  ];
  const data: PartsPublicMeta = {
    usdUyu,
    total: kinds.reduce((sum, item) => sum + item.count, 0),
    sources, kinds, conditions, systems, pieces: pieceCounts,
    brands: brands.map(row => ({ slug: row._id, name: row.name, count: row.count })),
    models: models.map(row => ({ slug: row._id.slug, brandSlug: row._id.brandSlug, count: row.count })),
    runs: [...kept.values()],
  };
  await CarPartMetaModel.updateOne({ docId: "public" }, { $set: { generatedAt: now, data } }, { upsert: true });
  return data;
}

/** Lo mínimo de cada aviso de Mercado Libre vigente para armar el diccionario de autos. */
export async function loadDictionaryRows(now: Date): Promise<Array<Pick<RawCarListing, "source" | "brandId" | "brand" | "modelId" | "model">>> {
  const connection = appConnection();
  if (connection.readyState !== 1) await connection.asPromise();
  const rows = await connection.collection("carlistings").find(
    { lastSeen: { $gte: plusDays(now.toISOString(), -21) }, retiredAt: null, "listing.source": "mercadolibre" },
    { projection: { _id: 0, "listing.source": 1, "listing.brandId": 1, "listing.brand": 1, "listing.modelId": 1, "listing.model": 1 } },
  ).toArray();
  return rows.map(row => row.listing);
}

/** Los avisos ya guardados cuyo título dice «por partes» o «para repuestos», vistos en los últimos 10 días. */
export async function loadVehicleAdverts(now: Date): Promise<{ cards: VehicleCard[]; listings: VehicleListing[] }> {
  const connection = appConnection();
  if (connection.readyState !== 1) await connection.asPromise();
  const since = plusDays(now.toISOString(), -10);
  const title = { $regex: "partes?\\b|re[sp]*uestos?\\b|desarm|desguace", $options: "i" };
  const cards = await connection.collection("carfbcards")
    .find({ lastSeen: { $gte: since }, "card.title": title }, { projection: { _id: 0, card: 1, item: 1, lastSeen: 1 } }).toArray();
  const listings = await connection.collection("carlistings")
    .find({ lastSeen: { $gte: since }, retiredAt: null, "listing.title": title }, { projection: { _id: 0, listing: 1, lastSeen: 1 } }).toArray();
  return {
    cards: cards.map(row => ({
      id: String(row.card.id), title: String(row.card.title ?? ""), city: row.card.city ?? null, picture: row.card.picture ?? null,
      isSold: Boolean(row.card.isSold || row.item?.isSold), isPending: Boolean(row.card.isPending || row.item?.isPending), lastSeen: String(row.lastSeen),
    })),
    listings: listings.map(row => ({
      id: String(row.listing.id ?? ""), source: String(row.listing.source), title: String(row.listing.title ?? ""),
      url: String(row.listing.permalink ?? ""), image: row.listing.picture ?? null, department: row.listing.department ?? null, lastSeen: String(row.lastSeen),
    })),
  };
}
