// Persistencia del registro del BCU en la base del backend (`cambio-uy`):
// - `bcu_registry`: un documento por institución (estado actual + sucursales con su historia).
// - `bcu_registry_events`: el historial, sólo se agrega.
// - `bcu_registry_meta`: un documento con la fecha de la última lectura y los conteos.
import { Schema } from "mongoose";

import { MongooseServer } from "../database";
import type { RegistryEvent, StoredInstitution } from "./diff";
import type { RegistryCategory } from "./parse";

const institutionSchema = new Schema({ nroinst: { type: String, required: true } }, { strict: false });
institutionSchema.index({ nroinst: 1 }, { unique: true });

const eventSchema = new Schema(
  { at: { type: String, required: true }, nroinst: { type: String, required: true }, type: { type: String, required: true } },
  { strict: false }
);
eventSchema.index({ at: -1 });
eventSchema.index({ nroinst: 1, at: -1 });

const metaSchema = new Schema({ key: String, doc: Schema.Types.Mixed }, { strict: false });
const META_KEY = "registry";

const institutionsDb = () => MongooseServer.getInstance("bcu_registry", institutionSchema);
const eventsDb = () => MongooseServer.getInstance("bcu_registry_events", eventSchema);
const metaDb = () => MongooseServer.getInstance("bcu_registry_meta", metaSchema);

export interface RegistryMeta {
  updatedAt: string;
  baselineAt: string | null;
  lists: Partial<Record<RegistryCategory, { rows: number; complete: boolean; error?: string }>>;
  fichasFailed: string[];
  eventsWritten: number;
  geocoded: number;
  trackedSynced: Array<{ origin: string; active: number; closed: number; error?: string }>;
}

/** Instituciones con su origen del sitio (si lo tiene); `_id` y `__v` fuera. */
export type StoredInstitutionDoc = StoredInstitution & { origin?: string | null; origins?: string[] };

export async function loadInstitutions(): Promise<StoredInstitutionDoc[]> {
  const rows = await institutionsDb().aggregate([{ $project: { _id: 0, __v: 0 } }]);
  return rows as StoredInstitutionDoc[];
}

export async function saveInstitutions(rows: StoredInstitutionDoc[]): Promise<void> {
  if (!rows.length) return;
  await institutionsDb().bulkUpsert(rows.map((row) => ({ filter: { nroinst: row.nroinst }, update: row })));
}

export async function appendEvents(events: RegistryEvent[]): Promise<void> {
  if (!events.length) return;
  await eventsDb().saveEntries(events);
}

export async function loadEvents(limit = 300): Promise<RegistryEvent[]> {
  const rows = await eventsDb().aggregate([{ $sort: { at: -1 } }, { $limit: Math.min(Math.max(limit, 1), 2000) }, { $project: { _id: 0, __v: 0 } }]);
  return rows as RegistryEvent[];
}

export async function loadRegistryMeta(): Promise<RegistryMeta | null> {
  const rows = await metaDb().aggregate([{ $match: { key: META_KEY } }, { $limit: 1 }]);
  return (rows[0]?.doc as RegistryMeta | undefined) ?? null;
}

export async function saveRegistryMeta(doc: RegistryMeta): Promise<void> {
  await metaDb().updateOne({ key: META_KEY }, { key: META_KEY, doc });
}
