// Dónde vive lo leído en las fotos: APP DB `computerphotospecs` (un documento por aviso, PRIVADA) y
// `computerphotospecmetas` (el resumen de la última corrida).
import { appConnection } from "../../appdb";
import { ComputerPhotoSpecModel } from "../../models/ComputerPhotoSpec";
import type { VisionFailure } from "../../vision/run";
import type { ComputerPhotoRead } from "../types";
import { nextPhotoTry } from "./queue";

const META = "computerphotospecmetas";
/** Cuánto se guarda la lectura de un aviso que el directorio dejó de ver (puede volver a aparecer). */
const KEEP_DAYS = 45;

const monthKey = (now: Date): string => now.toISOString().slice(0, 7);

/** Todas las lecturas, por slug. Sin `spend`: es contabilidad, no lectura. */
export async function loadPhotoReads(): Promise<Map<string, ComputerPhotoRead>> {
  const docs = await ComputerPhotoSpecModel.find({}).select({ _id: 0, __v: 0, spend: 0 }).maxTimeMS(60_000).lean<ComputerPhotoRead[]>().exec();
  return new Map(docs.map((doc) => [doc.slug, doc]));
}

/**
 * Lo gastado este mes, sumado de la propia colección: cada lectura suma en `spend.<AAAA-MM>` en vez
 * de pisar un costo, así una relectura dentro del mes no borra lo que costó la primera.
 */
export async function monthSpendUsd(now: Date): Promise<number> {
  const rows = await ComputerPhotoSpecModel.aggregate<{ usd: number }>([{ $group: { _id: null, usd: { $sum: { $ifNull: [`$spend.${monthKey(now)}`, 0] } } } }]).exec();
  return Number(rows[0]?.usd) || 0;
}

export async function savePhotoRead(read: Omit<ComputerPhotoRead, "failures" | "nextTryAt" | "spend">, costUsd: number, now: Date): Promise<void> {
  await ComputerPhotoSpecModel.updateOne(
    { slug: read.slug },
    { $set: { ...read, failures: 0, nextTryAt: null, lastError: null }, $inc: { [`spend.${monthKey(now)}`]: costUsd } },
    { upsert: true }
  );
}

/**
 * Una lectura que no sirvió, anotada igual para que espere su turno. No toca lo que una lectura
 * buena anterior dejó (`found`, `findings`): una relectura fallida no borra un dato bueno.
 */
export async function savePhotoFailure(
  subject: { slug: string; photoSig: string; failures: number },
  reason: VisionFailure,
  costUsd: number,
  now: Date,
  version: number
): Promise<void> {
  const failures = subject.failures + 1;
  const at = now.toISOString();
  await ComputerPhotoSpecModel.updateOne(
    { slug: subject.slug },
    {
      $set: { failures, nextTryAt: nextPhotoTry(reason, failures, now), failedAt: at, lastError: reason },
      $setOnInsert: { slug: subject.slug, version, readAt: at, found: false, photoSig: subject.photoSig, sent: [], kinds: [], findings: [], modelId: null },
      ...(costUsd > 0 ? { $inc: { [`spend.${monthKey(now)}`]: costUsd } } : {}),
    },
    { upsert: true }
  );
}

/**
 * Borra las lecturas viejas (45 días) de avisos que el directorio ya no ve. `liveSlugs` son los que
 * sigue viendo: la lectura de un aviso que lleva meses a la venta no se borra nunca, porque el
 * catálogo perdería sus piezas hasta que la cola lo volviera a mirar.
 */
export async function prunePhotoReads(now: Date, liveSlugs: readonly string[]): Promise<number> {
  const cut = new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString();
  const result = await ComputerPhotoSpecModel.deleteMany({
    slug: { $nin: [...liveSlugs] },
    readAt: { $lt: cut },
    $or: [{ failedAt: null }, { failedAt: { $lt: cut } }],
  });
  return result.deletedCount ?? 0;
}

export async function savePhotoRunMeta(data: Record<string, unknown>, now: Date): Promise<void> {
  await appConnection()
    .collection(META)
    .updateOne({ key: "run" }, { $set: { key: "run", updatedAt: now.toISOString(), data } }, { upsert: true });
}
