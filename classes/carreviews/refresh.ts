// Una corrida: leer hilos de los modelos que tocan, clasificar lo que espera y rehacer los puntajes. Los
// efectos (Reddit, la OMEN 15, la base) entran por `ReviewDeps`; los arma sync_car_reviews.ts.
import type { CarDictionary } from "../autos/catalog/dictionary";
import type { RedditCommentRaw, RedditPostRaw } from "../reddit";
import { REVIEW_BATCH, REVIEW_SCHEMA, REVIEW_SYSTEM, reviewPrompt, toOpinions } from "./classify";
import { capCandidates, HARVEST_POLICY, ownerCandidates, pickThreads, searchQuery, type ReviewCandidate, type ReviewModel } from "./harvest";
import { buildReviewReports } from "./score";
import type { ReviewStore, StoredThread } from "./store";
import { REVIEW_SUBS } from "./themes";

export const REVIEW_LIMITS = {
  /** Con menos avisos nadie filtra por ese modelo; quedan ~260, el 90 % de los avisos. */
  minListings: 10,
  /** Cada vuelta lee los hilos que siguen: los ya leídos no se repiten si no crecieron. */
  refreshDays: 15,
  /** Si una comunidad no contestó, el modelo vuelve antes, pero deja pasar a los demás. */
  retryDays: 2,
  /** 1,2 s cada uno (classes/reddit.ts): unos 20 minutos. */
  redditCalls: 900,
  /** Un modelo entero: una búsqueda por comunidad y un pedido por hilo. */
  callsPerModel: REVIEW_SUBS.length * (1 + HARVEST_POLICY.threadsPerSub),
  questionsPerRun: 30,
  /** El plan contesta 120 por día entre todos los jobs: la mitad queda para los demás. */
  questionsPerDay: 60,
  /** Un comentario sin clasificar no se guarda más que esto. */
  pendingDays: 30,
};

export interface ReviewDeps {
  /** `null` si Reddit no contestó; `[]` si contestó que no hay nada. */
  search: (sub: string, query: string) => Promise<RedditPostRaw[] | null>;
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
  /** Reddit no contestó ni una búsqueda de tres modelos seguidos. */
  redditDown: boolean;
  /** Comunidades que no contestaron ni una búsqueda en toda la corrida: cerradas, o con otro nombre. */
  silentSubs: string[];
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

async function harvestModel(deps: ReviewDeps, model: ReviewModel, rank: number, secret: string, limits: typeof REVIEW_LIMITS): Promise<{ calls: number; answered: string[]; threads: number; candidates: number }> {
  const found: ReviewCandidate[] = [];
  const threads: StoredThread[] = [];
  const at = deps.now().toISOString();
  let calls = 0;
  const answered: string[] = [];
  for (const { sub, country } of REVIEW_SUBS) {
    const results = await deps.search(sub, searchQuery(model));
    calls++;
    if (!results) continue;
    answered.push(sub);
    for (const post of pickThreads(results, model, await deps.store.knownThreads(results.map(row => row.id)))) {
      const comments = await deps.comments(sub, post.id);
      calls++;
      // Sin comentarios donde Reddit dijo que había, la lectura falló: el hilo queda para la próxima.
      if (!comments.length) continue;
      const known = await deps.store.knownCandidates(post.id);
      found.push(...ownerCandidates(post, comments, model, { country, secret, known, foundAt: at }));
      threads.push({ postId: post.id, sub, title: post.title, url: `https://www.reddit.com/r/${sub}/comments/${post.id}/`, comments: post.numComments, readAt: at });
    }
  }
  const kept = capCandidates(found, model);
  if (answered.length) {
    const days = answered.length === REVIEW_SUBS.length ? limits.refreshDays : limits.retryDays;
    await deps.store.saveHarvest(model, rank, kept, threads, new Date(deps.now().getTime() + days * 86_400_000).toISOString());
  }
  return { calls, answered, threads: threads.length, candidates: kept.length };
}

export async function refreshCarReviews(
  deps: ReviewDeps, dictionary: CarDictionary, options: { secret: string; limits?: typeof REVIEW_LIMITS },
): Promise<ReviewSummary> {
  const limits = options.limits ?? REVIEW_LIMITS;
  const { store } = deps;
  await store.ensureIndexes();
  const listed = await store.listedModels();
  const models = reviewModels(listed, dictionary);
  const summary: ReviewSummary = { models: 0, threads: 0, candidates: 0, questions: 0, classified: 0, opinions: 0, reports: 0, scored: 0, redditDown: false, silentSubs: [] };

  const dueAt = await store.dueAt();
  const now = deps.now().toISOString();
  const heard = new Set<string>();
  let calls = 0;
  let silent = 0;
  for (const [rank, model] of models.entries()) {
    if (calls + limits.callsPerModel > limits.redditCalls) break;
    if ((dueAt.get(model.marketSlug) ?? "") > now) continue;
    const read = await harvestModel(deps, model, rank, options.secret, limits);
    calls += read.calls;
    silent = read.answered.length ? 0 : silent + 1;
    if (silent >= 3) {
      summary.redditDown = true;
      break;
    }
    if (!read.answered.length) continue;
    for (const sub of read.answered) heard.add(sub);
    summary.models++;
    summary.threads += read.threads;
    summary.candidates += read.candidates;
  }

  if (summary.models >= 3) summary.silentSubs = REVIEW_SUBS.map(({ sub }) => sub).filter(sub => !heard.has(sub));

  const expired = await store.expirePending(new Date(deps.now().getTime() - limits.pendingDays * 86_400_000).toISOString());
  if (expired) deps.log(`${expired} comentarios sin clasificar en ${limits.pendingDays} días: se borró lo que decían`);

  let failed = 0;
  while (summary.questions < limits.questionsPerRun && failed < 2) {
    const batch = await store.pending(REVIEW_BATCH);
    if (!batch.length || !(await store.takeQuestion(deps.now().toISOString().slice(0, 10), limits.questionsPerDay))) break;
    summary.questions++;
    const opinions = toOpinions(await deps.ask({ system: REVIEW_SYSTEM, prompt: reviewPrompt(batch), schema: REVIEW_SCHEMA }), batch, dictionary);
    if (!opinions) {
      failed++;
      await store.postpone(batch);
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
  const worked = limits.redditCalls > 0 && !summary.redditDown && (!summary.questions || summary.classified > 0);
  await store.publish(reports, at, worked);
  summary.reports = reports.length;
  summary.scored = reports.filter(report => report.score !== null).length;
  deps.log(`${models.length} modelos con avisos suficientes, ${summary.models} leídos en esta corrida`);
  return summary;
}
