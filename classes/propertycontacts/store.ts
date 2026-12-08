// APP DB de los teléfonos de InfoCasas (`propertycontacts`): un documento por AVISO, no por persona,
// como en autos. Los escribe el job de contactos; ninguna publicación los toca.
import { appConnection } from "../appdb";

export const PROPERTY_CONTACT_COLLECTION = "propertycontacts";
export const PROPERTY_CONTACT_META_COLLECTION = "propertycontactmetas";
const HEALTH_KEY = "uy-property-contacts";
export const PROPERTY_CONTACT_MAX_AGE_DAYS = 30;

export interface PropertyContactRecord {
  listingId: string;
  propertyKey: string | null;
  operation: "rent" | "sale";
  url: string;
  agency: string | null;
  sellerType: string | null;
  phone: string;
  origin: "ui_whatsapp" | "ui_call" | "page_json";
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
  await ready();
  const PAGE = 300;
  const out: ContactTarget[] = [];
  const want = (vertical: "rent" | "sale"): boolean => operation === "both" || operation === vertical;

  if (want("rent")) {
    for (let page = 0; page < 15 && out.length < limit; page++) {
      const rows = await appConnection()
        .collection("rentallistings")
        .find({}, { projection: { _id: 0, key: 1, lastSeen: 1, offers: 1 } })
        .sort({ lastSeen: -1 })
        .skip(page * PAGE)
        .limit(PAGE)
        .toArray();
      if (!rows.length) break;
      for (const row of rows) {
        for (const offer of (row.offers as Array<Record<string, unknown>> | undefined) ?? []) {
          if (offer.source !== "infocasas" || typeof offer.listingId !== "string") continue;
          out.push({
            listingId: offer.listingId,
            propertyKey: typeof row.key === "string" ? row.key : null,
            operation: "rent",
            url: String(offer.url ?? ""),
            agency: agencyName(offer.agency),
            sellerType: typeof offer.sellerType === "string" ? offer.sellerType : null,
            propertyLastSeen: typeof row.lastSeen === "string" ? row.lastSeen : null,
          });
        }
      }
    }
  }
  if (want("sale")) {
    for (let page = 0; page < 15 && out.length < limit; page++) {
      const rows = await appConnection()
        .collection("propertysalelistings")
        .find({}, { projection: { _id: 0, id: 1, lastSeen: 1, listing: 1 } })
        .sort({ lastSeen: -1 })
        .skip(page * PAGE)
        .limit(PAGE)
        .toArray();
      if (!rows.length) break;
      for (const row of rows) {
        const listing = (row.listing ?? {}) as Record<string, unknown>;
        if (listing.source !== "infocasas" || typeof listing.listingId !== "string") continue;
        out.push({
          listingId: listing.listingId,
          propertyKey: typeof row.id === "string" ? row.id : null,
          operation: "sale",
          url: String(listing.url ?? ""),
          agency: agencyName(listing.agency),
          sellerType: typeof listing.sellerType === "string" ? listing.sellerType : null,
          propertyLastSeen: typeof row.lastSeen === "string" ? row.lastSeen : null,
        });
      }
    }
  }

  const seen = new Set<string>();
  const unique = out.filter(target => {
    if (!target.url || seen.has(target.listingId)) return false;
    seen.add(target.listingId);
    return true;
  });
  // Se consulta el lote ya recortado, no la colección entera.
  const batch = unique.slice(0, limit * 2);
  const known = await knownListingIds(batch.map(target => target.listingId));
  return batch.filter(target => !known.has(target.listingId)).slice(0, limit);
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

export async function loadHealth(): Promise<PropertyContactsHealth> {
  await ready();
  const doc = await meta().findOne({ key: HEALTH_KEY });
  const data = (doc?.data ?? {}) as Partial<PropertyContactsHealth>;
  return {
    lastAttemptAt: data.lastAttemptAt ?? null,
    note: data.note ?? null,
    failingSince: data.failingSince ?? null,
    sessionInvalidAt: data.sessionInvalidAt ?? null,
  };
}

export async function saveHealth(patch: Partial<PropertyContactsHealth>): Promise<void> {
  await ready();
  const current = await loadHealth();
  await meta().updateOne(
    { key: HEALTH_KEY },
    { $set: { updatedAt: new Date().toISOString(), data: { ...current, ...patch } } },
    { upsert: true },
  );
}
