// Una corrida de `currency-car-questions` (diaria):
//   1. leer los hilos nuevos de r/AutosUy y clasificar los que no se conocen;
//   2. juntar los hilos por pregunta (más las semillas) y calcular la respuesta de cada una;
//   3. guardar, y llevar los hilos de /oportunidades-reddit a su página propia.
//
// NO PUBLICA NADA EN REDDIT. Todo lo que sale a la red o a la base entra por `deps`.
import type { RedditPostRaw } from "../reddit";
import type { CarQuestionDoc } from "../models/CarQuestion";
import type { CarQuestionThreadDoc } from "../models/CarQuestionThread";
import { screenForOpportunity } from "../redditopps/screen";
import { analyzeSearch, searchIndexable, type CatalogRow } from "./analyze";
import { CLASSIFY_BATCH, type KnownModel, type ThreadVerdict } from "./classify";
import { compareSlug, searchSlug, type CarQuestionCriteria } from "./criteria";
import { SEED_COMPARES, SEED_SEARCHES } from "./seeds";

const DAY_MS = 86_400_000;
/** Con menos avisos que esto no se leyó el catálogo entero: mejor la respuesta de ayer. */
export const CATALOG_MIN_ROWS = 5_000;

export interface QuestionCatalog {
  rows: CatalogRow[];
  models: KnownModel[];
  /** Los modelos que el comparador puede poner lado a lado (`caradvisorsnapshots`). */
  comparable: ReadonlySet<string>;
}

export interface QuestionStore {
  knownThreads(ids: readonly string[]): Promise<Set<string>>;
  saveThreads(rows: readonly CarQuestionThreadDoc[]): Promise<void>;
  /** Todos los hilos que llevan a una pregunta propia. */
  questionThreads(): Promise<CarQuestionThreadDoc[]>;
  existingSlugs(): Promise<Set<string>>;
  saveQuestions(rows: readonly Omit<CarQuestionDoc, "createdAt">[], now: Date): Promise<void>;
  /** Los hilos de la cola de /oportunidades-reddit pasan a sugerir su página. */
  linkOpportunities(rows: readonly { postId: string; slug: string }[]): Promise<number>;
}

export interface QuestionDeps {
  fetchThreads(sinceUtcSeconds: number): Promise<RedditPostRaw[]>;
  loadCatalog(): Promise<QuestionCatalog>;
  classify(posts: readonly RedditPostRaw[], models: readonly KnownModel[]): Promise<Map<string, ThreadVerdict> | null>;
  store: QuestionStore;
}

export interface QuestionRunOptions {
  now?: number;
  /**
   * Cuántos días de hilos se leen (365: los ~10 pedidos del listado entero de Reddit). Lo ya
   * clasificado no se paga de nuevo, y un día perdido se recupera solo.
   */
  days?: number;
  classifyMax?: number;
  dryRun?: boolean;
}

export interface QuestionRunSummary {
  fetched: number;
  classified: number;
  failedBatches: number;
  byKind: Record<ThreadVerdict["kind"], number>;
  questions: number;
  indexable: number;
  created: string[];
  linked: number;
  /** Las preguntas con su respuesta, para mirarlas en un ensayo. */
  answers: { slug: string; asks: number; total: number | null; indexable: boolean }[];
  /** Motivo por el que no se escribió nada, o null. */
  aborted: string | null;
}

interface Question {
  slug: string;
  kind: "search" | "compare";
  criteria: CarQuestionCriteria | null;
  models: string[];
  asks: number;
  lastAskedAt: Date | null;
}

/** Los hilos y las semillas, juntados por slug. */
export function collectQuestions(threads: readonly CarQuestionThreadDoc[]): Question[] {
  const bySlug = new Map<string, Question>();
  for (const criteria of SEED_SEARCHES) {
    const slug = searchSlug(criteria);
    bySlug.set(slug, { slug, kind: "search", criteria, models: [], asks: 0, lastAskedAt: null });
  }
  for (const models of SEED_COMPARES) {
    const slug = compareSlug(models);
    bySlug.set(slug, { slug, kind: "compare", criteria: null, models: [...models].sort(), asks: 0, lastAskedAt: null });
  }
  for (const thread of threads) {
    if (!thread.slug || (thread.kind !== "search" && thread.kind !== "compare")) continue;
    const found = bySlug.get(thread.slug);
    const question: Question = found ?? {
      slug: thread.slug,
      kind: thread.kind,
      criteria: thread.criteria,
      models: thread.models,
      asks: 0,
      lastAskedAt: null,
    };
    question.asks++;
    if (!question.lastAskedAt || thread.askedAt > question.lastAskedAt) question.lastAskedAt = thread.askedAt;
    bySlug.set(thread.slug, question);
  }
  return [...bySlug.values()];
}

/** La respuesta de una pregunta con el catálogo de hoy. */
export function answerQuestion(question: Question, catalog: QuestionCatalog): Pick<CarQuestionDoc, "summary" | "indexable"> {
  if (question.kind === "compare") {
    // La tabla y el veredicto los arma el comparador en el app; acá sólo se decide si puede.
    return { summary: null, indexable: question.models.every((slug) => catalog.comparable.has(slug)) };
  }
  const summary = analyzeSearch(catalog.rows, question.criteria!);
  return { summary, indexable: searchIndexable(question.criteria!, summary) };
}

const threadRow = (post: RedditPostRaw, verdict: ThreadVerdict, now: Date): CarQuestionThreadDoc => ({
  postId: post.id,
  kind: verdict.kind,
  slug: verdict.slug,
  path: verdict.path,
  criteria: verdict.kind === "search" ? verdict.criteria : null,
  models: verdict.kind === "compare" ? verdict.models : [],
  askedAt: new Date(post.createdUtc * 1000),
  classifiedAt: now,
});

export async function refreshCarQuestions(deps: QuestionDeps, opts: QuestionRunOptions = {}): Promise<QuestionRunSummary> {
  const now = opts.now ?? Date.now();
  const nowDate = new Date(now);
  const out: QuestionRunSummary = {
    fetched: 0,
    classified: 0,
    failedBatches: 0,
    byKind: { search: 0, compare: 0, covered: 0, other: 0 },
    questions: 0,
    indexable: 0,
    created: [],
    linked: 0,
    answers: [],
    aborted: null,
  };

  const catalog = await deps.loadCatalog();
  if (catalog.rows.length < CATALOG_MIN_ROWS) {
    out.aborted = `el catálogo trajo ${catalog.rows.length} avisos (mínimo ${CATALOG_MIN_ROWS})`;
    return out;
  }

  // 1. Hilos. Reddit caído no frena la corrida: las respuestas se recalculan igual.
  const posts = await deps.fetchThreads(Math.floor((now - (opts.days ?? 365) * DAY_MS) / 1000));
  out.fetched = posts.length;
  const known = await deps.store.knownThreads(posts.map((post) => post.id));
  const queue = posts
    .filter((post) => !known.has(post.id) && screenForOpportunity(post).ok)
    .sort((a, b) => b.createdUtc - a.createdUtc)
    .slice(0, opts.classifyMax ?? 400);
  const fresh: CarQuestionThreadDoc[] = [];
  for (let start = 0; start < queue.length; start += CLASSIFY_BATCH) {
    const batch = queue.slice(start, start + CLASSIFY_BATCH);
    const verdicts = await deps.classify(batch, catalog.models);
    if (!verdicts) {
      out.failedBatches++;
      continue;
    }
    const rows = batch.flatMap((post) => {
      const verdict = verdicts.get(post.id);
      return verdict ? [threadRow(post, verdict, nowDate)] : [];
    });
    for (const row of rows) out.byKind[row.kind]++;
    out.classified += rows.length;
    fresh.push(...rows);
    if (!opts.dryRun) await deps.store.saveThreads(rows);
  }

  // 2. Preguntas y respuestas. En un ensayo lo recién leído no está en la base: se suma a mano.
  const stored = await deps.store.questionThreads();
  const threads = opts.dryRun ? [...stored, ...fresh] : stored;
  const existing = await deps.store.existingSlugs();
  const questions = collectQuestions(threads).map((question) => ({
    ...question,
    ...answerQuestion(question, catalog),
    analyzedAt: nowDate,
  }));
  out.questions = questions.length;
  out.indexable = questions.filter((question) => question.indexable).length;
  out.created = questions.filter((question) => question.indexable && !existing.has(question.slug)).map((question) => question.slug);
  out.answers = questions.map(({ slug, asks, summary, indexable }) => ({ slug, asks, total: summary?.total ?? null, indexable }));
  if (opts.dryRun) return out;

  // 3. Guardar.
  await deps.store.saveQuestions(questions, nowDate);
  // Una búsqueda con pocos avisos no va a Google, pero a quien preguntó le sirve: dice qué aflojar.
  const published = new Set(
    questions.filter((question) => question.indexable || question.summary?.relaxations.length).map((question) => question.slug)
  );
  out.linked = await deps.store.linkOpportunities(
    threads.flatMap((thread) => (thread.slug && published.has(thread.slug) ? [{ postId: thread.postId, slug: thread.slug }] : []))
  );
  return out;
}
