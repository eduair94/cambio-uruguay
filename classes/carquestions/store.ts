// Las lecturas y escrituras de `currency-car-questions` en la base del APP.
import { appConnection } from "../appdb";
import { CarQuestionModel } from "../models/CarQuestion";
import { CarQuestionThreadModel, type CarQuestionThreadDoc } from "../models/CarQuestionThread";
import { RedditOpportunityModel } from "../models/RedditOpportunity";
import type { CatalogRow } from "./analyze";
import type { KnownModel } from "./classify";
import type { QuestionCatalog, QuestionStore } from "./refresh";

const DAY_MS = 86_400_000;
export const QUESTIONS_PATH = "/autos-usados-uruguay/preguntas";
export const QUESTION_PAGE_TITLE = "La respuesta con los avisos de hoy";

/** Un aviso del catálogo, sólo con lo que cuenta una respuesta. */
export function catalogRow(doc: Record<string, any>): CatalogRow {
  return {
    marketSlug: String(doc.marketSlug ?? ""),
    brand: String(doc.brand ?? ""),
    model: String(doc.model ?? ""),
    year: Number(doc.year),
    km: typeof doc.km === "number" ? doc.km : null,
    priceUsd: Number(doc.priceUsd),
    transmission: doc.transmission ?? null,
    fuel: doc.fuel ?? null,
    body: doc.body?.type ?? null,
    sellerType: doc.sellerType ?? null,
    dealerName: doc.dealerName ?? null,
  };
}

export async function loadQuestionCatalog(now: number = Date.now()): Promise<QuestionCatalog> {
  const db = await appConnection().asPromise();
  const [meta, advisor] = await Promise.all([
    db.collection("carcatalogmetas").findOne({ key: "uy-cars" }, { projection: { "meta.freshDays": 1, "meta.models": 1 } }),
    db.collection("caradvisorsnapshots").findOne(
      { key: "used" },
      { projection: { "snapshot.data.models.marketSlug": 1, "snapshot.data.models.variants.fuel": 1 } }
    ),
  ]);
  const freshDays = Number(meta?.meta?.freshDays) || 4;
  const cursor = db.collection("carcatalog").find(
    {
      lastSeen: { $gte: new Date(now - freshDays * DAY_MS).toISOString() },
      // Una moneda deducida no es un precio publicado, y un auto con deuda o choque declarado no es
      // lo que pide quien pregunta qué comprar.
      currencyInferred: { $ne: true },
      "risks.0": { $exists: false },
      priceUsd: { $gt: 0 },
    },
    {
      projection: {
        _id: 0, marketSlug: 1, brand: 1, model: 1, year: 1, km: 1, priceUsd: 1,
        transmission: 1, fuel: 1, "body.type": 1, sellerType: 1, dealerName: 1,
      },
      batchSize: 2000,
      maxTimeMS: 120_000,
    }
  );
  const rows: CatalogRow[] = [];
  try {
    for await (const doc of cursor) rows.push(catalogRow(doc));
  } finally {
    await cursor.close();
  }
  const comparable = new Set<string>(
    (advisor?.snapshot?.data?.models ?? []).filter((model: any) => model.variants?.length).map((model: any) => String(model.marketSlug))
  );
  return { rows, models: (meta?.meta?.models ?? []) as KnownModel[], comparable };
}

export const mongoQuestionStore: QuestionStore = {
  async knownThreads(ids) {
    const rows = await CarQuestionThreadModel.find({ postId: { $in: [...ids] } }, { _id: 0, postId: 1 }).lean();
    return new Set(rows.map((row) => row.postId));
  },

  async saveThreads(rows) {
    if (!rows.length) return;
    await CarQuestionThreadModel.bulkWrite(
      rows.map((row) => ({ updateOne: { filter: { postId: row.postId }, update: { $set: row }, upsert: true } }))
    );
  },

  async questionThreads() {
    return (await CarQuestionThreadModel.find({ slug: { $ne: null } }, { _id: 0 }).lean()) as unknown as CarQuestionThreadDoc[];
  },

  async existingSlugs() {
    const rows = await CarQuestionModel.find({}, { _id: 0, slug: 1 }).lean();
    return new Set(rows.map((row) => row.slug));
  },

  async saveQuestions(rows, now) {
    if (!rows.length) return;
    await CarQuestionModel.bulkWrite(
      rows.map((row) => ({
        updateOne: { filter: { slug: row.slug }, update: { $set: row, $setOnInsert: { createdAt: now } }, upsert: true },
      }))
    );
  },

  async linkOpportunities(rows) {
    if (!rows.length) return 0;
    const done = await RedditOpportunityModel.bulkWrite(
      rows.map(({ postId, slug }) => {
        const path = `${QUESTIONS_PATH}/${slug}`;
        // Sólo los pendientes: lo que alguien ya contestó o descartó queda como lo dejó.
        return {
          updateOne: {
            filter: { postId, verdict: "recommend", state: "open", path: { $ne: path } },
            update: { $set: { path, pageTitle: QUESTION_PAGE_TITLE } },
          },
        };
      })
    );
    return done.modifiedCount ?? 0;
  },
};
