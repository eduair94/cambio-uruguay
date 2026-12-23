// APP DB del barrido de WhatsApp: `phonewachecks` (un documento por NÚMERO, no por aviso) y
// `phonewacheckmetas` (la salud de la corrida). Va aparte de `carcontacts`/`propertycontacts`
// porque `sync_autos` reescribe `carcontacts` entero en cada publicación: un veredicto guardado ahí
// se borraría cada hora. Las mesas de contactos lo cruzan por `phone`.
import { appConnection } from "../appdb";
import { ADVERT_VERTICALS } from "../advertcontacts/directories";
import { ADVERT_CONTACT_COLLECTION } from "../advertcontacts/store";
import { CAR_CONTACTS_COLLECTION, CAR_CONTACT_ML_COLLECTION, loadContactOptOuts } from "../autos/store";
import { carContactHash } from "../autos/contacts/optout";
import { PROPERTY_CONTACT_COLLECTION } from "../propertycontacts/store";
import type { WaProfileState } from "./profile";
import type { WaCheckRecord } from "./verdict";

export const WA_CHECK_COLLECTION = "phonewachecks";
export const WA_CHECK_META_COLLECTION = "phonewacheckmetas";
const HEALTH_KEY = "uy-contact-whatsapp";

const checks = () => appConnection().collection(WA_CHECK_COLLECTION);

async function ready(): Promise<void> {
  const connection = appConnection() as { readyState?: number; asPromise?: () => Promise<unknown> };
  if (connection.readyState !== 1 && typeof connection.asPromise === "function") await connection.asPromise();
}

export async function ensureIndexes(): Promise<void> {
  await ready();
  await checks().createIndex({ phone: 1 }, { unique: true, name: "phone_1" });
}

/**
 * Todos los teléfonos que hoy muestra alguna mesa de contactos: los de autos (texto del aviso,
 * automotoras y la sesión de Mercado Libre), los de viviendas y los de productos. Un número con baja pedida no se
 * consulta: la baja es "no usen mi número", y preguntarle a WhatsApp también es usarlo.
 */
export async function contactPhones(): Promise<{ phones: string[]; bySource: Record<string, number>; optedOut: number }> {
  await ready();
  const db = appConnection();
  const [cars, carsMl, properties, adverts, optOuts] = await Promise.all([
    // La línea de sucursal se consulta sólo desde la ficha, no alimenta la mesa.
    db.collection(CAR_CONTACTS_COLLECTION).distinct("phones.value", { origin: { $ne: "dealer_branch" } }),
    db.collection(CAR_CONTACT_ML_COLLECTION).distinct("phones.value"),
    db.collection(PROPERTY_CONTACT_COLLECTION).distinct("phone"),
    // Los tres escritorios: productos, y autos y alquileres de Marketplace en los suyos.
    db.collection(ADVERT_CONTACT_COLLECTION).distinct("phone", { vertical: { $in: [...ADVERT_VERTICALS] } }),
    loadContactOptOuts(),
  ]);
  const all = new Set<string>();
  let optedOut = 0;
  for (const value of [...cars, ...carsMl, ...properties, ...adverts]) {
    if (typeof value !== "string" || !value) continue;
    if (optOuts.has(carContactHash(value))) {
      optedOut++;
      continue;
    }
    all.add(value);
  }
  return {
    phones: [...all],
    bySource: { autos: cars.length, autosMl: carsMl.length, viviendas: properties.length, avisos: adverts.length },
    optedOut,
  };
}

export type StoredWaCheck = WaCheckRecord & WaProfileState;

export async function loadRecords(phones: readonly string[]): Promise<Map<string, StoredWaCheck>> {
  await ready();
  const out = new Map<string, StoredWaCheck>();
  const CHUNK = 2_000;
  for (let i = 0; i < phones.length; i += CHUNK) {
    const rows = await checks()
      .find({ phone: { $in: phones.slice(i, i + CHUNK) } }, { projection: { _id: 0 } })
      .toArray();
    for (const row of rows) out.set(String(row.phone), row as unknown as StoredWaCheck);
  }
  return out;
}

export async function saveRecords(records: readonly WaCheckRecord[]): Promise<void> {
  if (!records.length) return;
  await ready();
  await checks().bulkWrite(
    records.map(record => ({
      updateOne: { filter: { phone: record.phone }, update: { $set: record }, upsert: true },
    })),
    { ordered: false }
  );
}

/**
 * El perfil de un número que ya tiene veredicto. Sólo `$set` de los campos del perfil y sin upsert:
 * escribir el perfil nunca toca el veredicto ni crea un número que el barrido no conoce.
 */
export async function saveProfileStates(updates: ReadonlyArray<{ phone: string; state: WaProfileState }>): Promise<void> {
  if (!updates.length) return;
  await ready();
  await checks().bulkWrite(
    updates.map(({ phone, state }) => ({ updateOne: { filter: { phone }, update: { $set: state } } })),
    { ordered: false }
  );
}

/** Cuántos números con WhatsApp tienen perfil guardado, para el meta. */
export async function countProfiles(): Promise<{ withProfile: number; business: number }> {
  await ready();
  const [withProfile, business] = await Promise.all([
    checks().countDocuments({ status: "yes", profile: { $type: "object" } }),
    checks().countDocuments({ status: "yes", "profile.isBusiness": true }),
  ]);
  return { withProfile, business };
}

/** Cuántos números con veredicto hay guardados, para el resumen y el meta. */
export async function countByStatus(): Promise<{ yes: number; no: number; pending: number }> {
  await ready();
  const rows = await checks()
    .aggregate<{ _id: string | null; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }])
    .toArray();
  const get = (status: string | null) => rows.find(row => row._id === status)?.n ?? 0;
  return { yes: get("yes"), no: get("no"), pending: get(null) };
}

export interface WaCheckHealth {
  lastRunAt: string;
  checked: number;
  settled: number;
  failed: number;
  due: number;
  totals: { yes: number; no: number; pending: number };
  profiles: { read: number; failed: number; withProfile: number; business: number };
  note: string | null;
  failingSince: string | null;
}

export async function saveHealth(health: WaCheckHealth): Promise<void> {
  await ready();
  await appConnection()
    .collection(WA_CHECK_META_COLLECTION)
    .updateOne({ key: HEALTH_KEY }, { $set: { key: HEALTH_KEY, ...health } }, { upsert: true });
}

export async function loadFailingSince(): Promise<string | null> {
  await ready();
  const row = await appConnection().collection(WA_CHECK_META_COLLECTION).findOne({ key: HEALTH_KEY });
  return typeof row?.failingSince === "string" ? row.failingSince : null;
}
