// APP DB de los teléfonos de InfoCasas (`propertycontacts`): un documento por AVISO, no por persona,
// como en autos. Los escribe el job de contactos; ninguna publicación los toca.
import { appConnection } from "../appdb";
import { publicAdvertiserFields, publicAdvertiserUrl } from "../rentals/advertiser";
import { casaswebReference } from "../rentals/casaswebContacts";
import type { RentalOffer } from "../rentals/types";

export const PROPERTY_CONTACT_COLLECTION = "propertycontacts";
export const PROPERTY_CONTACT_META_COLLECTION = "propertycontactmetas";
const HEALTH_KEY = "uy-property-contacts";
/** La corrida de Mercado Libre anota en su propio documento: la salud de InfoCasas no se mezcla. */
export const ML_HEALTH_KEY = "uy-property-contacts-ml";
export const PROPERTY_CONTACT_MAX_AGE_DAYS = 30;

export interface PropertyContactRecord {
  listingId: string;
  propertyKey: string | null;
  operation: "rent" | "sale";
  url: string;
  agency: string | null;
  sellerType: string | null;
  phone: string;
  origin: "ui_whatsapp" | "ui_call" | "page_json" | "ml_session";
  observedAt: string;
  updatedAt?: string;
  /** `lastSeen` del aviso al momento de la lectura: con eso se poda lo que ya no está. */
  propertyLastSeen: string | null;
}

export interface PropertyContactsHealth {
  lastAttemptAt: string | null;
  note: string | null;
  failingSince: string | null;
  sessionInvalidAt: string | null;
}

export interface ContactTarget {
  listingId: string;
  propertyKey: string | null;
  operation: "rent" | "sale";
  url: string;
  agency: string | null;
  sellerType: string | null;
  propertyLastSeen: string | null;
}

const contacts = () => appConnection().collection(PROPERTY_CONTACT_COLLECTION);
const meta = () => appConnection().collection(PROPERTY_CONTACT_META_COLLECTION);

/** La colección nativa no encola: sin la conexión abierta, `find(...)` tira. Igual que en autos. */
async function ready(): Promise<void> {
  const connection = appConnection() as { readyState?: number; asPromise?: () => Promise<unknown> };
  if (connection.readyState !== 1 && typeof connection.asPromise === "function") await connection.asPromise();
}

/**
 * Los índices de la colección. `listingId` lo usa cada guardado (upsert por aviso), `propertyKey` la
 * ficha y el botón «Ver teléfono» del sitio (una consulta por vivienda, app/server/utils/
 * propertyContactStore.ts) y `phone` la baja de un número, que lo borra de todos los avisos. Hasta el
 * 2026-12-09 no había ninguno: cada guardado recorría la colección entera.
 */
export async function ensureIndexes(): Promise<void> {
  await ready();
  await contacts().createIndex({ listingId: 1 }, { name: "listingId_1" });
  await contacts().createIndex({ propertyKey: 1 }, { name: "propertyKey_1" });
  await contacts().createIndex({ phone: 1 }, { name: "phone_1" });
}

const agencyName = (agency: unknown): string | null => {
  const row = agency as { name?: unknown; key?: unknown } | null;
  if (typeof row?.name === "string" && row.name.trim()) return row.name.trim().slice(0, 120);
  if (typeof row?.key === "string" && row.key.trim()) return row.key.trim().slice(0, 120);
  return null;
};

/** ¿Los listingId de este lote ya están guardados? Se consulta el lote, no la colección entera. */
export async function knownListingIds(ids: readonly string[]): Promise<Set<string>> {
  await ready();
  if (!ids.length) return new Set();
  const rows = await contacts().find({ listingId: { $in: [...ids] } }, { projection: { _id: 0, listingId: 1 } }).toArray();
  return new Set(rows.map(row => String(row.listingId)));
}

/**
 * A quién se le lee el teléfono: avisos de InfoCasas, los más nuevos primero, saltando lo ya guardado.
 * Se ordena por el índice de `lastSeen` y se filtra en JS a propósito: filtrar por `offers.source`
 * deja el orden en memoria sobre decenas de miles de documentos.
 */
export async function contactTargets(limit: number, operation: "rent" | "sale" | "both"): Promise<ContactTarget[]> {
  await ready()
  const PAGE = 300
  const out: ContactTarget[] = []
  const seen = new Set<string>()
  const want = (vertical: "rent" | "sale"): boolean => operation === "both" || operation === vertical
  // Con las dos operaciones, la mitad del tope para cada una: si no, los alquileres (más nuevos y
  // más numerosos) se comen el presupuesto entero y las ventas no se tocan nunca.
  const cap = operation === "both" ? Math.ceil(limit / 2) : limit

  // Se salta lo ya guardado DENTRO del recorrido: el tope es de avisos nuevos, no de candidatos.
  // Si no, después de unas corridas la ventana más nueva queda cubierta y el job no avanza nunca.
  const collect = async (rows: unknown[], horizontal: "rent" | "sale"): Promise<number> => {
    const page: ContactTarget[] = []
    for (const raw of rows) {
      const row = raw as Record<string, unknown>
      const offers = horizontal === "rent"
        ? ((row.offers as Array<Record<string, unknown>> | undefined) ?? [])
        : [(row.listing as Record<string, unknown> | undefined) ?? {}]
      for (const offer of offers) {
        if (offer.source !== "infocasas" || typeof offer.listingId !== "string") continue
        if (!offer.url || seen.has(offer.listingId)) continue
        seen.add(offer.listingId)
        page.push({
          listingId: offer.listingId,
          propertyKey: String((horizontal === "rent" ? row.key : row.id) ?? "") || null,
          operation: horizontal,
          url: String(offer.url),
          agency: agencyName(offer.agency),
          sellerType: typeof offer.sellerType === "string" ? offer.sellerType : null,
          propertyLastSeen: typeof row.lastSeen === "string" ? row.lastSeen : null,
        })
      }
    }
    const known = await knownListingIds(page.map(target => target.listingId))
    const added = page.filter(target => !known.has(target.listingId))
    out.push(...added)
    return added.length
  }

  if (want("rent")) {
    let added = 0
    for (let page = 0; page < 30 && added < cap; page++) {
      const rows = await appConnection()
        .collection("rentallistings")
        .find({}, { projection: { _id: 0, key: 1, lastSeen: 1, offers: 1 } })
        .sort({ lastSeen: -1 })
        .skip(page * PAGE)
        .limit(PAGE)
        .toArray()
      if (!rows.length) break
      added += await collect(rows, "rent")
    }
  }
  if (want("sale")) {
    let added = 0
    for (let page = 0; page < 30 && added < cap; page++) {
      const rows = await appConnection()
        .collection("propertysalelistings")
        .find({}, { projection: { _id: 0, id: 1, lastSeen: 1, listing: 1 } })
        .sort({ lastSeen: -1 })
        .skip(page * PAGE)
        .limit(PAGE)
        .toArray()
      if (!rows.length) break
      added += await collect(rows, "sale")
    }
  }
  return out.slice(0, limit)
}

// Las mismas fechas que en la ficha de alquiler (app/utils/rentals.ts) y mlDetailTargets.
const ML_RENTAL_STALE_DAYS = 10;
type ContactOffer = Pick<RentalOffer, "listingId" | "url" | "lastSeen" | "source" | "agency" | "sellerType" | "publicContact">;

function mlRentalLink(offer: ContactOffer): boolean {
  if (offer.source !== "mercadolibre" || typeof offer.url !== "string") return false;
  const id = /^https:\/\/[a-z]+\.mercadolibre\.com\.uy\/MLU-(\d+)(?:[-/?#]|$)/i.exec(offer.url)?.[1];
  return !!id && offer.listingId === `mercadolibre:MLU${id}`;
}

/** Sólo afecta el orden. El canal comercial se muestra en su propio aviso, nunca en el de ML. */
function hasVisiblePhone(offer: ContactOffer, now: string): boolean {
  if (!offer.publicContact || (offer.source !== "casasweb" && offer.source !== "elpais")) return false;
  const url = publicAdvertiserUrl(offer.url);
  if (!url) return false;
  if (offer.source === "casasweb") {
    const ref = casaswebReference(offer.listingId);
    if (!ref || !url.startsWith("https://casasweb.com/ALQUILER_") || !url.endsWith(`_${ref}`)) return false;
  } else {
    const id = /^elpais:([a-f0-9]{24})$/.exec(offer.listingId)?.[1];
    if (!id || url !== `https://inmuebles.elpais.com.uy/property/${id}`) return false;
  }
  const { publicContact } = publicAdvertiserFields({ publicContact: offer.publicContact }, { source: offer.source, url, now });
  return !!publicContact?.channels.some(channel => channel.kind === "phone" || channel.kind === "whatsapp");
}

/** Un aviso reagrupado sigue leído, pero su número no se traslada a la nueva vivienda. */
async function coveredRentals(offersByKey: Map<string, ContactOffer[]>, now: Date) {
  const ids = [...offersByKey.values()].flatMap(offers => offers.map(offer => offer.listingId));
  const covered = new Set<string>();
  const readMl = new Set<string>();
  if (!ids.length) return { covered, readMl };
  const rows = await contacts().find(
    { listingId: { $in: ids }, operation: "rent" },
    { projection: { _id: 0, listingId: 1, propertyKey: 1, origin: 1, observedAt: 1 } },
  ).toArray();
  for (const row of rows) {
    const observed = Date.parse(row.observedAt);
    const age = now.getTime() - observed;
    if (!Number.isFinite(age) || age < -86_400_000 || age > PROPERTY_CONTACT_MAX_AGE_DAYS * 86_400_000) continue;
    if (row.origin === "ml_session") readMl.add(row.listingId);
    const offer = offersByKey.get(row.propertyKey)?.find(item => item.listingId === row.listingId);
    if (!offer) continue;
    if (offer.source === "mercadolibre" ? row.origin === "ml_session" : ["ui_call", "ui_whatsapp", "page_json"].includes(row.origin)) {
      covered.add(row.propertyKey);
    }
  }
  return { covered, readMl };
}

/**
 * El cupo de ML va a una sola oferta por vivienda, las más nuevas primero. Las ventas vienen
 * únicamente de InfoCasas y Casasweb: recorrerlas no aporta ningún candidato de Mercado Libre.
 */
export async function mlPropertyTargets(limit: number): Promise<ContactTarget[]> {
  if (limit <= 0) return [];
  await ready();
  const now = new Date();
  const nowIso = now.toISOString();
  const cutoff = new Date(now.getTime() - ML_RENTAL_STALE_DAYS * 86_400_000).toISOString().slice(0, 10);
  const pageSize = 300;
  const out: ContactTarget[] = [];
  const seen = new Set<string>();
  for (let page = 0; page < 12; page++) {
    const rows = await appConnection().collection("rentallistings")
      .find({ lastSeen: { $gte: cutoff } }, { projection: {
        _id: 0, key: 1, "offers.source": 1, "offers.listingId": 1, "offers.lastSeen": 1, "offers.url": 1,
        "offers.agency.name": 1, "offers.agency.key": 1, "offers.sellerType": 1,
        "offers.publicContact.version": 1, "offers.publicContact.channels": 1,
      } })
      .sort({ freshAt: -1, key: 1 })
      .skip(page * pageSize)
      .limit(pageSize)
      .toArray();
    const offersByKey = new Map<string, ContactOffer[]>();
    const deferred = new Set<string>();
    for (const row of rows) {
      if (typeof row.key !== "string" || !row.key || !Array.isArray(row.offers)) continue;
      const live: ContactOffer[] = row.offers.filter((offer: ContactOffer) =>
        typeof offer?.lastSeen === "string" && offer.lastSeen >= cutoff && typeof offer.listingId === "string"
      );
      const offers = live.filter(offer =>
        mlRentalLink(offer) || (offer.source === "infocasas" && /^https:\/\/(?:[a-z0-9-]+\.)*infocasas\.com\.uy\//i.test(offer.url))
      );
      if (!offers.some(offer => offer.source === "mercadolibre")) continue;
      offersByKey.set(row.key, offers);
      if (live.some(offer => hasVisiblePhone(offer, nowIso))) deferred.add(row.key);
    }
    const { covered, readMl } = await coveredRentals(offersByKey, now);
    const ordered = [...offersByKey].sort(([a], [b]) => Number(deferred.has(a)) - Number(deferred.has(b)));
    for (const [key, offers] of ordered) {
      if (covered.has(key)) continue;
      const ml = offers
        .filter(offer => offer.source === "mercadolibre" && !seen.has(offer.listingId) && !readMl.has(offer.listingId))
        .sort((a, b) => b.lastSeen.localeCompare(a.lastSeen))[0];
      if (!ml) continue;
      seen.add(ml.listingId);
      out.push({
        listingId: ml.listingId, propertyKey: key, operation: "rent", url: ml.url,
        agency: agencyName(ml.agency), sellerType: ml.sellerType ?? null, propertyLastSeen: ml.lastSeen,
      });
      if (out.length >= limit) return out;
    }
    if (rows.length < pageSize) break;
  }
  return out;
}

export async function saveContact(record: PropertyContactRecord): Promise<void> {
  await ready();
  await contacts().updateOne(
    { listingId: record.listingId },
    { $set: { ...record, updatedAt: new Date().toISOString() } },
    { upsert: true },
  );
}

/** Lo que ya no se ve en el directorio (aviso viejo o retirado) se va con él. */
export async function pruneContacts(now: Date): Promise<number> {
  await ready();
  const cutoff = new Date(now.getTime() - PROPERTY_CONTACT_MAX_AGE_DAYS * 86_400_000).toISOString();
  const removed = await contacts().deleteMany({ propertyLastSeen: { $lt: cutoff } });
  return removed.deletedCount ?? 0;
}

export async function loadHealth(key = HEALTH_KEY): Promise<PropertyContactsHealth> {
  await ready();
  const doc = await meta().findOne({ key });
  const data = (doc?.data ?? {}) as Partial<PropertyContactsHealth>;
  return {
    lastAttemptAt: data.lastAttemptAt ?? null,
    note: data.note ?? null,
    failingSince: data.failingSince ?? null,
    sessionInvalidAt: data.sessionInvalidAt ?? null,
  };
}

export async function saveHealth(patch: Partial<PropertyContactsHealth>, key = HEALTH_KEY): Promise<void> {
  await ready();
  const current = await loadHealth(key);
  await meta().updateOne(
    { key },
    { $set: { updatedAt: new Date().toISOString(), data: { ...current, ...patch } } },
    { upsert: true },
  );
}
