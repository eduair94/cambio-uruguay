// Las tres colecciones del termómetro, en la APP DB (spec §6), más la lectura de `marketseries`.
// `markettrends` (una por serie) y `markettrendmetas` (`summary`) se reescriben en cada corrida;
// `markettrendreports` (una por mes) se inserta una sola vez y NUNCA se reescribe: el informe es la
// foto congelada del mes.
import { appConnection } from "../appdb";
import { MARKET_SERIES_COLLECTION } from "../marketseries/store";
import type { MarketSeriesDoc } from "../marketseries/types";
import type { MarketTrendDoc, MarketTrendReport, MarketTrendSummary } from "./types";

export const MARKET_TRENDS_COLLECTION = "markettrends";
export const MARKET_TREND_REPORTS_COLLECTION = "markettrendreports";
export const MARKET_TREND_METAS_COLLECTION = "markettrendmetas";
const BATCH = 1000;

/** Insert-only: on an existing month the update does nothing ([RF 3]). */
export function reportUpsertOperation(report: MarketTrendReport) {
  return { filter: { key: report.key }, update: { $setOnInsert: report }, options: { upsert: true as const } };
}

/** A plain replacement (no pipeline), so no value is ever read as a field path. */
export function trendWriteOperation(doc: MarketTrendDoc) {
  return { replaceOne: { filter: { key: doc.key }, replacement: doc, upsert: true as const } };
}

export async function ensureTrendIndexes(): Promise<void> {
  const db = appConnection();
  await db.collection(MARKET_TRENDS_COLLECTION).createIndex({ key: 1 }, { unique: true });
  await db.collection(MARKET_TRENDS_COLLECTION).createIndex({ vertical: 1 });
  await db.collection(MARKET_TREND_REPORTS_COLLECTION).createIndex({ key: 1 }, { unique: true });
  await db.collection(MARKET_TREND_METAS_COLLECTION).createIndex({ key: 1 }, { unique: true });
}

/** Every `marketseries` cohort, without the daily histograms (~4 400 docs × ~75 points). */
export async function loadMarketSeries(): Promise<MarketSeriesDoc[]> {
  const out: MarketSeriesDoc[] = [];
  const cursor = appConnection()
    .collection(MARKET_SERIES_COLLECTION)
    .find({}, { projection: { _id: 0, hists: 0 }, batchSize: 500, maxTimeMS: 120_000 });
  try {
    for await (const row of cursor) out.push(row as unknown as MarketSeriesDoc);
  } finally {
    await cursor.close();
  }
  return out;
}

export async function loadPreviousTrends(): Promise<Map<string, MarketTrendDoc>> {
  const out = new Map<string, MarketTrendDoc>();
  const cursor = appConnection()
    .collection(MARKET_TRENDS_COLLECTION)
    .find({}, { projection: { _id: 0 }, batchSize: 1000, maxTimeMS: 120_000 });
  try {
    for await (const row of cursor) {
      const doc = row as unknown as MarketTrendDoc;
      out.set(doc.key, doc);
    }
  } finally {
    await cursor.close();
  }
  return out;
}

export async function loadTrendSummary(): Promise<MarketTrendSummary | null> {
  const doc = await appConnection()
    .collection(MARKET_TREND_METAS_COLLECTION)
    .findOne({ key: "summary" }, { projection: { _id: 0 }, maxTimeMS: 10_000 });
  return doc as unknown as MarketTrendSummary | null;
}

export async function reportExists(month: string): Promise<boolean> {
  const n = await appConnection().collection(MARKET_TREND_REPORTS_COLLECTION).countDocuments({ key: month }, { limit: 1, maxTimeMS: 10_000 });
  return n > 0;
}

/** Newest stored report month (AAAA-MM), or null. */
export async function latestReportMonth(): Promise<string | null> {
  const doc = await appConnection()
    .collection(MARKET_TREND_REPORTS_COLLECTION)
    .find({}, { projection: { _id: 0, key: 1 }, sort: { key: -1 }, limit: 1, maxTimeMS: 10_000 })
    .next();
  return (doc?.key as string | undefined) ?? null;
}

export async function saveTrends(docs: readonly MarketTrendDoc[], summary: MarketTrendSummary): Promise<void> {
  const collection = appConnection().collection(MARKET_TRENDS_COLLECTION);
  for (let i = 0; i < docs.length; i += BATCH)
    await collection.bulkWrite(docs.slice(i, i + BATCH).map(trendWriteOperation) as any, { ordered: false });
  await appConnection().collection(MARKET_TREND_METAS_COLLECTION).replaceOne({ key: "summary" }, summary, { upsert: true });
}

/** A cohort that left `marketseries` stops being rewritten; after this many days its document goes. */
export const TREND_STALE_DAYS = 7;

/** Filter of the `markettrends` documents not rewritten in the last TREND_STALE_DAYS days before `asOf`. */
export function staleTrendFilter(asOf: string): { updatedAt: { $lt: string } } {
  const cutoff = new Date(Date.parse(`${asOf}T00:00:00Z`) - TREND_STALE_DAYS * 86_400_000).toISOString().slice(0, 10);
  return { updatedAt: { $lt: cutoff } };
}

/** Deletes the stale documents (only after a successful daily write); returns how many. */
export async function pruneStaleTrends(asOf: string): Promise<number> {
  const result = await appConnection().collection(MARKET_TRENDS_COLLECTION).deleteMany(staleTrendFilter(asOf));
  return result.deletedCount ?? 0;
}

/** Inserts the month's report if there is none; returns whether this call inserted it. */
export async function saveReportIfAbsent(report: MarketTrendReport): Promise<boolean> {
  const op = reportUpsertOperation(report);
  const result = await appConnection().collection(MARKET_TREND_REPORTS_COLLECTION).updateOne(op.filter, op.update, op.options);
  return result.upsertedCount === 1;
}
