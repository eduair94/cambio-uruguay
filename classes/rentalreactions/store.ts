// APP DB `rentalreactionvideos`: un documento por video mirado, con los avisos que muestra y los que
// el directorio tiene. La API del sitio lee SÓLO una proyección campo por campo
// (app/utils/rentalReactionsPublic.ts): el texto del aviso original, los candidatos descartados, las
// razones del modelo y el costo se quedan acá.
import { appConnection } from "../appdb";

export const REACTIONS_COLLECTION = "rentalreactionvideos";

const DAY = 86_400_000;
/** Espera después de la falla N (1, 2, ≥ 3): un video que no se pudo bajar no se reintenta cada día. */
const RETRY_DAYS = [1, 3, 14];
/** Después de tantas fallas el video se deja: el embed ya ni lo muestra. */
export const MAX_FAILURES = 4;

export const monthKey = (now: Date): string => now.toISOString().slice(0, 7);

export interface StoredMatch {
  key: string;
  listingIds: string[];
  signals: string[];
  reason: string;
}

export interface StoredSegment {
  startSec: number;
  endSec: number;
  overlayText: string;
  neighborhood: string | null;
  bedrooms: number | null;
  price: number | null;
  commonExpenses: number | null;
  currency: "UYU" | "USD" | null;
  listingText: string;
  candidates: number;
  /** Cuántos pasaron por la primera pasada (Haiku) y cuántos por la confirmación. */
  compared: number;
  confirmed: number;
  matches: StoredMatch[];
}

export interface VideoDoc {
  _id: string;
  network: "tiktok";
  videoId: string;
  url: string;
  channelId: string;
  channel: { name: string; tiktok: string; instagram: string | null; blurb: string };
  publishedAt: string;
  caption: string;
  title: string;
  durationSec: number;
  segments: StoredSegment[];
  matchedKeys: string[];
  matchedListingIds: string[];
  ok: true;
  schema: number;
  model: string;
  readAt: string;
  costUsd: number;
}

export interface VideoState {
  ok: boolean;
  failures: number;
  nextTryAt?: string;
}

const collection = () => appConnection().collection(REACTIONS_COLLECTION);

let indexed = false;
async function ensureIndexes(): Promise<void> {
  if (indexed) return;
  indexed = true;
  await Promise.all([
    collection().createIndex({ matchedKeys: 1 }),
    collection().createIndex({ matchedListingIds: 1 }),
    collection().createIndex({ ok: 1, publishedAt: -1 }),
  ]).catch(error => console.warn(`[rental-reactions] índices: ${String((error as Error)?.message || error)}`));
}

export async function loadStates(ids: readonly string[]): Promise<Map<string, VideoState>> {
  const out = new Map<string, VideoState>();
  if (!ids.length) return out;
  const docs = await collection()
    .find({ _id: { $in: [...ids] } } as any, { projection: { ok: 1, failures: 1, nextTryAt: 1 } })
    .toArray();
  for (const doc of docs as any[]) {
    out.set(String(doc._id), {
      ok: doc.ok === true,
      failures: Number(doc.failures) || 0,
      nextTryAt: typeof doc.nextTryAt === "string" ? doc.nextTryAt : undefined,
    });
  }
  return out;
}

/** ¿Toca mirar este video ahora? Uno ya leído no se vuelve a mirar (cuesta y no cambia). */
export function isDue(state: VideoState | undefined, now: Date): boolean {
  if (!state) return true;
  if (state.ok) return false;
  if (state.failures >= MAX_FAILURES) return false;
  return !state.nextTryAt || state.nextTryAt <= now.toISOString();
}

/** Lo gastado este mes, sumado de la colección (cada lectura suma en `spend.<AAAA-MM>`). */
export async function monthSpendUsd(now: Date): Promise<number> {
  const field = `$spend.${monthKey(now)}`;
  const rows = await collection().aggregate([{ $group: { _id: null, usd: { $sum: { $ifNull: [field, 0] } } } }]).toArray();
  return Number(rows[0]?.usd) || 0;
}

export async function saveVideo(doc: VideoDoc, now: Date): Promise<void> {
  await ensureIndexes();
  const { _id, costUsd, ...rest } = doc;
  await collection().updateOne(
    { _id } as any,
    {
      $set: { ...rest, costUsd, failures: 0 },
      $unset: { nextTryAt: "", lastFailure: "" },
      $inc: { [`spend.${monthKey(now)}`]: costUsd },
    },
    { upsert: true },
  );
}

export async function saveFailure(
  id: string,
  base: { videoId: string; url: string; channelId: string; publishedAt: string },
  failure: string,
  costUsd: number,
  now: Date,
  previous: VideoState | undefined,
): Promise<void> {
  await ensureIndexes();
  const failures = (previous?.failures ?? 0) + 1;
  const wait = RETRY_DAYS[Math.min(failures, RETRY_DAYS.length) - 1]!;
  await collection().updateOne(
    { _id: id } as any,
    {
      $set: {
        ...base,
        network: "tiktok",
        ok: false,
        failures,
        lastFailure: failure.slice(0, 300),
        nextTryAt: new Date(now.getTime() + wait * DAY).toISOString(),
        readAt: now.toISOString(),
      },
      $inc: { [`spend.${monthKey(now)}`]: costUsd },
    },
    { upsert: true },
  );
}
