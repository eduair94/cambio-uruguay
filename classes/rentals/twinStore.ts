// Dónde vive "la misma vivienda por sus fotos": APP DB, tres colecciones PRIVADAS que ninguna API lee
// y que nunca se copian a `rentallistings` mientras el trabajo corra en sombra.
import { appConnection } from "../appdb";
import type { TwinAdvert, TwinEdge, TwinGroup } from "./twins";
import type { RentalOffer } from "./types";

export const TWIN_PRINTS_COLLECTION = "rentalphotoprints";
export const TWIN_GROUPS_COLLECTION = "rentaltwingroups";
export const TWIN_META_COLLECTION = "rentaltwinmetas";
/** Los portales con galería propia y URL estable. */
export const TWIN_SOURCES = ["mercadolibre", "infocasas", "elpais", "casasweb", "alquileresuy"] as const;
/** Lo mismo que muestra el directorio (`RENTAL_STALE_DAYS`, app/utils/rentals.ts). */
const LIVE_DAYS = 10;
const PRINT_TTL_DAYS = 60;
/** Una foto que falla se reintenta a los dos días; a la tercera se la da por ilegible. */
const RETRY_DAYS = 2;
const MAX_FAILS = 3;
const CHUNK = 1_000;

const day = (date: Date): string => date.toISOString().slice(0, 10);

export function twinAdvertFromOffer(key: string, offer: RentalOffer): TwinAdvert | null {
  const identity = offer.identity;
  if (!identity || !offer.listingId) return null;
  const images = [offer.image, ...(offer.details?.images ?? [])].filter((url): url is string => typeof url === "string" && /^https:\/\//.test(url));
  const hidden = identity.addressHidden === true;
  return {
    id: offer.listingId,
    key,
    source: offer.source,
    title: offer.title ?? "",
    address: hidden ? "" : (identity.address ?? ""),
    description: identity.description ?? offer.details?.description ?? "",
    seller: offer.sellerName ?? "",
    department: identity.department ?? "",
    neighborhood: identity.neighborhood ?? "",
    propertyType: identity.propertyType,
    bedrooms: identity.bedrooms ?? null,
    bathrooms: identity.bathrooms ?? null,
    area: identity.area ?? null,
    price: offer.price,
    currency: offer.currency,
    latitude: hidden ? null : (identity.latitude ?? null),
    longitude: hidden ? null : (identity.longitude ?? null),
    firstSeen: offer.firstSeen,
    lastSeen: offer.lastSeen,
    images: [...new Set(images)],
  };
}

/** Los avisos vigentes de los portales con galería, leídos por tandas y sin lo que no se compara. */
export async function loadTwinAdverts(now: Date): Promise<TwinAdvert[]> {
  const since = day(new Date(now.getTime() - LIVE_DAYS * 86_400_000));
  const projection: Record<string, 0 | 1> = { _id: 0, key: 1 };
  for (const field of ["source", "listingId", "title", "sellerName", "price", "currency", "image", "firstSeen", "lastSeen", "identity", "details.images", "details.description"]) projection[`offers.${field}`] = 1;
  const cursor = appConnection().collection("rentallistings").find({ lastSeen: { $gte: since }, "offers.source": { $in: [...TWIN_SOURCES] } }, { projection }).batchSize(500);
  const adverts = new Map<string, TwinAdvert>();
  for await (const row of cursor) {
    for (const offer of (row.offers ?? []) as RentalOffer[]) {
      if (!(TWIN_SOURCES as readonly string[]).includes(offer.source) || !(offer.lastSeen >= since)) continue;
      const advert = twinAdvertFromOffer(String(row.key), offer);
      if (advert) adverts.set(advert.id, advert);
    }
  }
  return [...adverts.values()];
}

export interface StoredPrints {
  /** Huella por URL; vacía = esa foto no se va a poder leer. */
  prints: Map<string, string>;
  /** Fotos que fallaron y todavía no toca reintentar. */
  waiting: Set<string>;
  /** Fotos que fallaron y ya toca reintentar. */
  retrying: Set<string>;
  /** Fotos vigentes con la huella guardada hace más de un mes: hay que renovarlas o el TTL las borra. */
  aging: string[];
}

/** Las huellas de las fotos pedidas. Recorre la colección una vez: casi todo lo que guarda se usa. */
export async function loadPrints(urls: Iterable<string>, now: Date): Promise<StoredPrints> {
  const stored: StoredPrints = { prints: new Map(), waiting: new Set(), retrying: new Set(), aging: [] };
  const wanted = new Set(urls);
  const renew = now.getTime() - (PRINT_TTL_DAYS / 2) * 86_400_000;
  const cursor = appConnection().collection(TWIN_PRINTS_COLLECTION).find({}, { projection: { print: 1, fails: 1, retryAt: 1, at: 1 } }).batchSize(5_000);
  for await (const row of cursor) {
    const url = String(row._id);
    if (!wanted.has(url)) continue;
    if (typeof row.print === "string") stored.prints.set(url, row.print);
    else if (row.fails >= MAX_FAILS) stored.prints.set(url, "");
    else if (row.retryAt > now) stored.waiting.add(url);
    else stored.retrying.add(url);
    if (stored.prints.has(url) && !(row.at?.getTime() > renew)) stored.aging.push(url);
  }
  return stored;
}

/** Una foto que sigue publicada no se vuelve a bajar: el TTL cuenta desde la última vez que se la vio. */
export async function renewPrints(urls: readonly string[], now: Date): Promise<void> {
  for (let i = 0; i < urls.length; i += CHUNK) await appConnection().collection(TWIN_PRINTS_COLLECTION).updateMany({ _id: { $in: urls.slice(i, i + CHUNK) } } as any, { $set: { at: now } });
}

/** Lo que dejó cada foto: su huella (vacía si no hay nada que leer) o una falla que se reintenta. */
export interface PhotoOutcome {
  url: string;
  print?: string;
}

export async function savePrints(rows: readonly PhotoOutcome[], now: Date): Promise<void> {
  if (!rows.length) return;
  const retryAt = new Date(now.getTime() + RETRY_DAYS * 86_400_000);
  await appConnection().collection(TWIN_PRINTS_COLLECTION).bulkWrite(
    rows.map(({ url, print }) => ({
      updateOne: {
        filter: { _id: url } as any,
        update: print === undefined ? { $set: { retryAt, at: now }, $inc: { fails: 1 } } : { $set: { print, at: now }, $unset: { fails: "", retryAt: "" } },
        upsert: true,
      },
    })),
    { ordered: false },
  );
}

/** Los grupos de esta corrida reemplazan a los anteriores; primero se escribe y después se borra. */
export async function saveGroups(groups: readonly TwinGroup[], edges: readonly TwinEdge[], adverts: ReadonlyMap<string, TwinAdvert>, now: Date): Promise<void> {
  const collection = appConnection().collection(TWIN_GROUPS_COLLECTION);
  const proof = new Map<string, TwinEdge[]>();
  const groupOf = new Map(groups.flatMap(group => group.ids.map(id => [id, group.ids[0]!] as const)));
  for (const edge of edges) {
    const id = groupOf.get(edge.a);
    if (edge.verdict.level !== "same" || !id || id !== groupOf.get(edge.b)) continue;
    const list = proof.get(id);
    if (list) list.push(edge);
    else proof.set(id, [edge]);
  }
  for (let i = 0; i < groups.length; i += CHUNK) {
    await collection.bulkWrite(groups.slice(i, i + CHUNK).map(group => {
      const id = group.ids[0]!;
      const doc = {
        ...group,
        sources: [...new Set(group.ids.map(advert => adverts.get(advert)!.source))].sort(),
        proof: (proof.get(id) ?? []).slice(0, 30).map(edge => ({ a: edge.a, b: edge.b, ...edge.verdict })),
        runAt: now,
      };
      return { replaceOne: { filter: { _id: id } as any, replacement: doc, upsert: true } };
    }), { ordered: false });
  }
  await collection.deleteMany({ runAt: { $lt: now } });
}

export async function saveTwinMeta(summary: Record<string, unknown>, now: Date): Promise<void> {
  await appConnection().collection(TWIN_PRINTS_COLLECTION).createIndex({ at: 1 }, { expireAfterSeconds: PRINT_TTL_DAYS * 86_400 });
  await appConnection().collection(TWIN_META_COLLECTION).replaceOne({ _id: "latest" } as any, { ...summary, finishedAt: new Date(), startedAt: now }, { upsert: true });
}
