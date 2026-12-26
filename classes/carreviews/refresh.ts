// Una corrida: leer hilos de los modelos que tocan, clasificar lo que espera y rehacer los puntajes. Los
// efectos (Reddit, la OMEN 15, la base) entran por `ReviewDeps`; los arma sync_car_reviews.ts.
import type { CarDictionary } from "../autos/catalog/dictionary";
import type { RedditCommentRaw, RedditPostRaw } from "../reddit";
import { REVIEW_BATCH, REVIEW_SCHEMA, REVIEW_SYSTEM, reviewPrompt, toOpinions } from "./classify";
import { capCandidates, ownerCandidates, pickThreads, searchQuery, type ReviewCandidate, type ReviewModel } from "./harvest";
import { buildReviewReports } from "./score";
import type { ReviewStore, StoredThread } from "./store";
import { REVIEW_SUBS } from "./themes";

export const REVIEW_LIMITS = {
  /** Con menos avisos nadie filtra por ese modelo; quedan ~260, el 90 % de los avisos. */
  minListings: 10,
  /** Cada vuelta lee los hilos que siguen: los ya leídos no se repiten si no crecieron. */
  refreshDays: 15,
  /** 1,2 s cada uno (classes/reddit.ts): unos 20 minutos. */
  redditCalls: 900,
  /** Un modelo entero: sus búsquedas y sus hilos. */
  callsPerModel: 30,
  questionsPerRun: 40,
  /** El plan contesta 120 por día entre todos los jobs. */
  questionsPerDay: 80,
};

export interface ReviewDeps {
  search: (sub: string, query: string) => Promise<RedditPostRaw[]>;
  comments: (sub: string, postId: string) => Promise<RedditCommentRaw[]>;
  /** `null` si nadie contestó. */
  ask: (question: { system: string; prompt: string; schema: unknown }) => Promise<unknown | null>;
  store: ReviewStore;
  now: () => Date;
  log: (line: string) => void;
}

export interface ReviewSummary {
  models: number;
  threads: number;
  candidates: number;
  questions: number;
  classified: number;
  opinions: number;
  reports: number;
  scored: number;
  /** Se pidió y Reddit no devolvió ni un hilo. */
  redditDown: boolean;
}

/** Los modelos del directorio que el diccionario sabe reconocer en un texto. */
export function reviewModels(listed: ReadonlyArray<{ slug: string; listings: number }>, dictionary: CarDictionary): ReviewModel[] {
  const brands = new Map(dictionary.brands.map(brand => [brand.brandId, brand]));
  const bySlug = new Map(dictionary.models.map(model => [`${brands.get(model.brandId)!.slug}-${model.slug}`, model]));
  return [...listed]
    .filter(row => row.listings >= REVIEW_LIMITS.minListings)
    .sort((a, b) => b.listings - a.listings || a.slug.localeCompare(b.slug))
    .flatMap(({ slug }) => {
      const model = bySlug.get(slug);
      return model
        ? [{ marketSlug: slug, brand: model.brand, model: model.model, names: model.names, brandNames: brands.get(model.brandId)!.aliases }]
        : [];
    });
}

async function harvestModel(deps: ReviewDeps, model: ReviewModel, rank: number, secret: string): Promise<{ calls: number; posts: number; threads: number; candidates: number }> {
  const found: ReviewCandidate[] = [];
  const threads: StoredThread[] = [];
  const at = deps.now().toISOString();
  let calls = 0;
  let posts = 0;
  for (const { sub, country } of REVIEW_SUBS) {
    const results = await deps.search(sub, searchQuery(model));
    calls++;
    posts += results.length;
    for (const post of pickThreads(results, model, await deps.store.knownThreads(results.map(row => row.id)))) {
      const comments = await deps.comments(sub, post.id);
      calls++;
      // Sin comentarios donde Reddit dijo que había, la lectura falló: el hilo queda para la próxima.
      if (!comments.length) continue;
      const known = await deps.store.knownCandidates(post.id);
      found.push(...ownerCandidates(post, comments, model, { country, secret, known }));
      threads.push({ postId: post.id, sub, title: post.title, url: `https://www.reddit.com/r/${sub}/comments/${post.id}/`, comments: post.numComments, readAt: at });
    }
  }
  const kept = capCandidates(found, model);
  // Una búsqueda que no devolvió nada en ninguna comunidad es Reddit caído, no un modelo sin dueños.
  if (posts) await deps.store.saveHarvest(model, rank, kept, threads, at);
  return { calls, posts, threads: threads.length, candidates: kept.length };
}

export async function refreshCarReviews(
  deps: ReviewDeps, dictionary: CarDictionary, options: { secret: string; limits?: typeof REVIEW_LIMITS },
): Promise<ReviewSummary> {
  const limits = options.limits ?? REVIEW_LIMITS;
  const { store } = deps;
  await store.ensureIndexes();
  const listed = await store.listedModels();
  const models = reviewModels(listed, dictionary);
  const summary: ReviewSummary = { models: 0, threads: 0, candidates: 0, questions: 0, classified: 0, opinions: 0, reports: 0, scored: 0, redditDown: false };

  const harvested = await store.harvestedAt();
  const due = new Date(deps.now().getTime() - limits.refreshDays * 86_400_000).toISOString();
  let calls = 0;
  let empty = 0;
  for (const [rank, model] of models.entries()) {
    if (calls + limits.callsPerModel > limits.redditCalls) break;
    if ((harvested.get(model.marketSlug) ?? "") > due) continue;
    const read = await harvestModel(deps, model, rank, options.secret);
    calls += read.calls;
    empty = read.posts ? 0 : empty + 1;
    if (empty >= 3) {
      summary.redditDown = true;
      break;
    }
    if (!read.posts) continue;
    summary.models++;
    summary.threads += read.threads;
    summary.candidates += read.candidates;
  }

  let failed = 0;
  while (summary.questions < limits.questionsPerRun && failed < 2) {
    const batch = await store.pending(REVIEW_BATCH);
    if (!batch.length || !(await store.takeQuestion(deps.now().toISOString().slice(0, 10), limits.questionsPerDay))) break;
    summary.questions++;
    const opinions = toOpinions(await deps.ask({ system: REVIEW_SYSTEM, prompt: reviewPrompt(batch), schema: REVIEW_SCHEMA }), batch, dictionary);
    if (!opinions) {
      failed++;
      continue;
    }
    failed = 0;
    await store.saveBatch(batch, opinions);
    summary.classified += batch.length;
    summary.opinions += opinions.length;
  }

  const { forum, votes, threads } = await store.loadForScore();
  const at = deps.now().toISOString();
  const reports = buildReviewReports(forum, votes, new Map(listed.map(({ slug, brand, model }) => [slug, { brand, model }])), threads, at);
  await store.publish(reports, at);
  summary.reports = reports.length;
  summary.scored = reports.filter(report => report.score !== null).length;
  deps.log(`${models.length} modelos con avisos suficientes, ${harvested.size + summary.models} leídos alguna vez`);
  return summary;
}
