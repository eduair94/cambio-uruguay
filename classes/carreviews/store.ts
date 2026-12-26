// Las opiniones de dueños en la base del app. Privadas `carreviewthreads`, `carreviewcandidates`,
// `carreviewopinions`, `carreviewvotes` (la escribe el sitio) y `carreviewmetas`; pública `carreviewreports`.
import { appConnection } from "../appdb";
import type { PublicCarReviewReport } from "../autos/publicTypes";
import type { ReviewOpinion } from "./classify";
import type { ReviewCandidate, ReviewModel } from "./harvest";
import type { CountedOpinion, ReviewThread } from "./score";

const THREADS = "carreviewthreads";
const CANDIDATES = "carreviewcandidates";
const OPINIONS = "carreviewopinions";
const VOTES = "carreviewvotes";
const METAS = "carreviewmetas";
const REPORTS = "carreviewreports";
const CHUNK = 500;

export interface StoredThread extends ReviewThread {
  comments: number;
  readAt: string;
}

const db = async () => {
  const connection = appConnection();
  if (connection.readyState !== 1) await connection.asPromise();
  return connection;
};

async function upsert(name: string, key: string, rows: readonly object[], insertOnly = false): Promise<void> {
  const collection = (await db()).collection(name);
  for (let index = 0; index < rows.length; index += CHUNK) {
    await collection.bulkWrite(rows.slice(index, index + CHUNK).map(row => ({
      updateOne: {
        filter: { [key]: (row as Record<string, unknown>)[key] },
        update: insertOnly ? { $setOnInsert: row } : { $set: row },
        upsert: true,
      },
    })), { ordered: false });
  }
}

export const reviewStore = {
  async ensureIndexes(): Promise<void> {
    const connection = await db();
    await Promise.all([
      connection.collection(THREADS).createIndex({ postId: 1 }, { unique: true }),
      connection.collection(CANDIDATES).createIndex({ id: 1 }, { unique: true }),
      connection.collection(CANDIDATES).createIndex({ done: 1, rank: 1 }),
      connection.collection(CANDIDATES).createIndex({ postId: 1 }),
      connection.collection(OPINIONS).createIndex({ id: 1 }, { unique: true }),
      connection.collection(VOTES).createIndex({ marketSlug: 1, person: 1 }, { unique: true }),
      connection.collection(METAS).createIndex({ key: 1 }, { unique: true }),
      connection.collection(REPORTS).createIndex({ marketSlug: 1 }, { unique: true }),
    ]);
  },

  /** Los modelos con avisos, de más a menos, para saber por dónde empezar. */
  async listedModels(): Promise<Array<{ slug: string; brand: string; model: string; listings: number }>> {
    const meta = await (await db()).collection("carcatalogmetas").findOne({ key: "uy-cars" }, { projection: { "meta.models": 1 } });
    return meta?.meta?.models ?? [];
  },

  async harvestedAt(): Promise<Map<string, string>> {
    const rows = await (await db()).collection(METAS).find({ key: /^model:/ }).toArray();
    return new Map(rows.map(row => [String(row.key).slice(6), String(row.harvestedAt)]));
  },

  /** Cuántos comentarios tenía cada hilo la última vez que se leyó. */
  async knownThreads(ids: readonly string[]): Promise<Map<string, number>> {
    const rows = await (await db()).collection(THREADS).find({ postId: { $in: [...ids] } }, { projection: { postId: 1, comments: 1 } }).toArray();
    return new Map(rows.map(row => [String(row.postId), Number(row.comments) || 0]));
  },

  async knownCandidates(postId: string): Promise<Set<string>> {
    const rows = await (await db()).collection(CANDIDATES).find({ postId }, { projection: { id: 1 } }).toArray();
    return new Set(rows.map(row => String(row.id)));
  },

  /** Los hilos se guardan al final: un corte antes vuelve a leerlos. */
  async saveHarvest(model: ReviewModel, rank: number, candidates: readonly ReviewCandidate[], threads: readonly StoredThread[], at: string): Promise<void> {
    await upsert(CANDIDATES, "id", candidates.map(row => ({ ...row, rank, done: false })), true);
    await upsert(THREADS, "postId", threads);
    await upsert(METAS, "key", [{ key: `model:${model.marketSlug}`, harvestedAt: at }]);
  },

  async pending(limit: number): Promise<ReviewCandidate[]> {
    const rows = await (await db()).collection(CANDIDATES).find({ done: false }, { projection: { _id: 0, rank: 0, done: 0 } }).sort({ rank: 1 }).limit(limit).toArray();
    return rows as unknown as ReviewCandidate[];
  },

  /** Primero las opiniones, después los comentarios como leídos, y ahí se borra lo que decían. */
  async saveBatch(batch: readonly ReviewCandidate[], opinions: readonly ReviewOpinion[]): Promise<void> {
    await upsert(OPINIONS, "id", opinions);
    await (await db()).collection(CANDIDATES).updateMany(
      { id: { $in: batch.map(row => row.id) } },
      { $set: { done: true }, $unset: { text: "", title: "", person: "" } },
    );
  },

  /** Reserva una pregunta del día antes de hacerla; `false` si ya no quedan. */
  async takeQuestion(day: string, max: number): Promise<boolean> {
    const metas = (await db()).collection(METAS);
    await metas.updateOne({ key: "questions" }, [{ $set: { day, asked: { $cond: [{ $eq: ["$day", day] }, "$asked", 0] } } }], { upsert: true });
    const taken = await metas.updateOne({ key: "questions", day, asked: { $lt: max } }, { $inc: { asked: 1 } });
    return taken.modifiedCount === 1;
  },

  async loadForScore(): Promise<{ forum: CountedOpinion[]; votes: CountedOpinion[]; threads: Map<string, ReviewThread> }> {
    const connection = await db();
    const all = (name: string): Promise<unknown[]> => connection.collection(name).find({}, { projection: { _id: 0 } }).toArray();
    const [forum, votes, threads] = await Promise.all([all(OPINIONS), all(VOTES), all(THREADS)]);
    return {
      forum: forum as CountedOpinion[],
      votes: votes as CountedOpinion[],
      threads: new Map((threads as StoredThread[]).map(thread => [thread.postId, thread])),
    };
  },

  async publish(reports: readonly PublicCarReviewReport[], at: string): Promise<{ written: number; removed: number }> {
    if (!reports.length) return { written: 0, removed: 0 };
    await upsert(REPORTS, "marketSlug", reports);
    const gone = await (await db()).collection(REPORTS).deleteMany({ marketSlug: { $nin: reports.map(report => report.marketSlug) } });
    await upsert(METAS, "key", [{ key: "run", updatedAt: at, reports: reports.length, scored: reports.filter(report => report.score !== null).length }]);
    return { written: reports.length, removed: gone.deletedCount ?? 0 };
  },
};

/** Lo que `currency-autos` copia a cada aviso. */
export async function loadReviewReports(): Promise<PublicCarReviewReport[]> {
  return (await (await db()).collection(REPORTS).find({ score: { $ne: null } }, { projection: { _id: 0, marketSlug: 1, score: 1, people: 1 } }).toArray()) as unknown as PublicCarReviewReport[];
}
export type ReviewStore = typeof reviewStore;
