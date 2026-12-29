// Una corrida del termómetro. Modo diario: baja los DOS últimos meses completos de Arctic Shift,
// clasifica lo que no está en la base, recalcula esas filas mensuales, refresca votos y borrados de
// lo de los últimos 30 días y rehace el snapshot. Con Arctic Shift caído, lo nuevo sale de los
// listados de Reddit y se SUMA a las filas (fromReddit). Modo semilla (--seed <dir>): importa de una vez el
// corpus clasificado (texts.jsonl + state.json) y rehace el snapshot.
import fs from "fs";
import path from "path";
import { buildSnapshot } from "./analyze";
import { classifyComments, classifyPosts, CLASSIFIER_MODEL } from "./classify";
import { isCandidateComment, isGone, isMarketThread } from "./filter";
import { fetchFred } from "./fred";
import { ArcticUnavailableError, fetchRange } from "./harvest";
import { lexCounts } from "./lexicon";
import { fetchInfoLive, fetchNewestSince } from "../reddit";
import * as store from "./store";
import type { ThreadInfo } from "./rubric";
import { SUB } from "./types";
import type { ArcticComment, ArcticPost, CharruaText, HarvestState, Label, LexKey, MonthRow } from "./types";
import { VALIDATION } from "./validation";

export interface RefreshReport {
  mode: "seed" | "daily" | "authors";
  newPosts: number;
  newComments: number;
  classified: number;
  failed: number;
  live: number;
  texts: number;
  wrote: boolean;
  reason?: string;
  /** La fuente está caída y lo publicado todavía es reciente: día perdido, no una falla nuestra. */
  sourceDown?: boolean;
  /** Arctic Shift no contestó y lo nuevo salió de los listados de Reddit. */
  viaReddit?: boolean;
  /** Los listados de Reddit no llegaron hasta lo ya contado: quedó un hueco hasta que vuelva Arctic. */
  gap?: boolean;
}

const DAY = 86400000;
const ym = (t: number) => new Date(t * 1000).toISOString().slice(0, 7);
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const threadOf = (c: { link_id?: string }) => (c.link_id || "").replace("t3_", "");

/** Un snapshot con 10 % menos de textos que el guardado es una corrida rota, no una noticia. */
export function isThin(texts: number, previous: number): boolean {
  return previous > 0 && texts < previous * 0.9;
}

/** Días sin una corrida buena que se toleran con Arctic Shift caído antes de fallar. */
export const OUTAGE_GRACE_DAYS = 7;

/**
 * Con Arctic Shift caído (CAMBIO-URUGUAY-BACKEND-1T, 22/12/2026: 500 «Technical difficulties» en
 * todos los subreddits) saltear el día no pierde nada: cada corrida relee los dos últimos meses. Pero
 * sólo dentro de la gracia; pasada, o sin saber cuándo fue la última buena, la corrida falla.
 */
export function outageTolerated(lastRunAt: string | undefined, now: Date): boolean {
  const age = now.getTime() - Date.parse(lastRunAt ?? "");
  return age >= 0 && age <= OUTAGE_GRACE_DAYS * DAY;
}

/** Cuánto para atrás se rehacen los meses completados con Reddit: un hueco que Arctic no llena nunca no crece sin fin. */
const REBUILD_DAYS = 120;

/** El mes anterior y el corriente; desde antes si hay meses completados con Reddit por rehacer. */
function monthBounds(now: Date, redditSince?: number): { from: number; to: number; months: string[] } {
  const rebuild = Math.max((redditSince ?? Infinity) * 1000, now.getTime() - REBUILD_DAYS * DAY);
  const start = new Date(Math.min(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1), rebuild));
  const months: string[] = [];
  for (let t = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1); t <= now.getTime(); ) {
    months.push(ym(t / 1000));
    const d = new Date(t);
    t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
  }
  return { from: Date.parse(`${months[0]}-01T00:00:00Z`) / 1000, to: Math.floor(now.getTime() / 1000) + 1, months };
}

interface Harvest {
  posts: ArcticPost[];
  comments: ArcticComment[];
  months: string[];
  /** Con Reddit las filas se SUMAN, y sólo con lo posterior a este segundo. */
  addAfter?: number;
}

async function fromArctic(state: HarvestState, now: Date): Promise<Harvest> {
  const { from, to, months } = monthBounds(now, state.redditSince);
  const posts = await fetchRange<ArcticPost>("posts", from, to);
  const comments = await fetchRange<ArcticComment>("comments", from, to);
  return { posts, comments, months };
}

/**
 * Lo nuevo desde los listados de Reddit, para cuando Arctic Shift no contesta (caído desde el
 * 17/12/2026, CAMBIO-URUGUAY-BACKEND-1T). Reddit no guarda lo borrado y sus listados terminan en
 * ~1.000 elementos (doce días de comentarios), así que no alcanza para rehacer un mes: se suma lo
 * posterior a lo ya contado, y cuando Arctic vuelve se rehacen esos meses enteros.
 */
async function fromReddit(state: HarvestState, report: RefreshReport): Promise<Harvest | null> {
  let covered = state.coveredTo;
  if (covered == null) {
    covered = (await store.latestTextUtc()) ?? undefined;
    if (covered == null) return null;
    // Se anota antes de guardar ningún texto (también con --dry-run, que los guarda): si la corrida
    // muriera después, el texto más nuevo sería uno suyo y todo lo pendiente pasaría por contado.
    await store.saveState({ ...state, coveredTo: covered });
  }
  // El listado trae lo ESTRICTAMENTE posterior: el segundo de menos incluye el texto a reintentar.
  const since = Math.min(covered, state.retryFrom == null ? covered : state.retryFrom - 1);
  const posts = await fetchNewestSince<ArcticPost>(SUB, "new", since);
  const comments = posts && (await fetchNewestSince<ArcticComment>(SUB, "comments", since));
  if (!posts || !comments || !(posts.items.length + comments.items.length)) return null;
  const oldest = Math.min(...comments.items.map((c) => c.created_utc));
  report.viaReddit = true;
  report.gap = !comments.reached && oldest > covered;
  const months = [...new Set([...posts.items, ...comments.items].map((x) => ym(x.created_utc)))].sort();
  return { posts: posts.items, comments: comments.items, months, addAfter: covered };
}

function addRows(a: MonthRow | undefined, b: MonthRow): MonthRow {
  if (!a) return b;
  const lex = { ...a.lex };
  for (const k of Object.keys(b.lex) as LexKey[]) lex[k] = (lex[k] || 0) + b.lex[k];
  return {
    m: a.m,
    posts: a.posts + b.posts,
    comments: a.comments + b.comments,
    candidates: a.candidates + b.candidates,
    classified: a.classified + b.classified,
    lex,
    lexN: a.lexN + b.lexN,
  };
}

function postDoc(p: ArcticPost, k: Label): CharruaText {
  return {
    rid: `t3_${p.id}`,
    kind: "post",
    author: p.author || "",
    thread: p.id,
    title: p.title || "",
    body: isGone(p.selftext) ? "" : clip(p.selftext || "", 1500),
    createdAt: new Date(p.created_utc * 1000),
    month: ym(p.created_utc),
    score: p.score ?? 0,
    comments: p.num_comments ?? 0,
    flair: p.link_flair_text ?? null,
    rel: k.rel,
    stance: k.stance,
    themes: k.themes,
    ai: k.ai,
    event: k.event,
    persona: k.persona,
    gone: !!p.removed_by_category || p.title === "[deleted by user]",
    url: `https://www.reddit.com${p.permalink || `/r/CharruaDevs/comments/${p.id}/`}`,
    model: CLASSIFIER_MODEL,
  };
}

function commentDoc(c: ArcticComment, k: Label, threadTitle: string): CharruaText {
  const pid = threadOf(c);
  return {
    rid: `t1_${c.id}`,
    kind: "comment",
    author: c.author || "",
    thread: pid,
    title: threadTitle,
    body: clip((c.body || "").trim(), 1500),
    createdAt: new Date(c.created_utc * 1000),
    month: ym(c.created_utc),
    score: c.score ?? 0,
    rel: k.rel,
    stance: k.stance,
    themes: k.themes,
    ai: k.ai,
    event: k.event,
    gone: false,
    url: `https://www.reddit.com/r/CharruaDevs/comments/${pid}/_/${c.id}/`,
    model: CLASSIFIER_MODEL,
  };
}

async function importSeed(dir: string): Promise<{ texts: number; state: HarvestState }> {
  const state = JSON.parse(fs.readFileSync(path.join(dir, "state.json"), "utf8")) as HarvestState;
  const lines = fs.readFileSync(path.join(dir, "texts.jsonl"), "utf8").split("\n").filter(Boolean);
  let batch: CharruaText[] = [];
  let n = 0;
  for (const line of lines) {
    const d = JSON.parse(line) as Omit<CharruaText, "createdAt"> & { createdAt: string };
    batch.push({ ...d, createdAt: new Date(d.createdAt) });
    if (batch.length >= 5000) {
      n += await store.upsertTexts(batch);
      batch = [];
    }
  }
  if (batch.length) n += await store.upsertTexts(batch);
  return { texts: n, state: { months: state.months } };
}

/**
 * `--authors <archivo.jsonl>`: pega el autor sobre el corpus ya sembrado, que se escribio sin el.
 * Una linea por texto, `{ "rid": "t1_xxx", "author": "usuario" }`. Se corre una vez; despues cada
 * texto nuevo llega con autor.
 */
async function importAuthors(file: string): Promise<number> {
  const lines = fs.readFileSync(file, "utf8").split("\n").filter(Boolean);
  let batch: Array<{ rid: string; author: string }> = [];
  let n = 0;
  for (const line of lines) {
    const d = JSON.parse(line) as { rid?: string; author?: string };
    if (!d.rid || !d.author) continue;
    batch.push({ rid: d.rid, author: d.author });
    if (batch.length >= 5000) {
      n += await store.backfillAuthors(batch);
      batch = [];
    }
  }
  if (batch.length) n += await store.backfillAuthors(batch);
  return n;
}

async function daily(state: HarvestState, now: Date, report: RefreshReport): Promise<HarvestState> {
  const harvest = await fromArctic(state, now).catch(async (err) => {
    const reddit = err instanceof ArcticUnavailableError ? await fromReddit(state, report) : null;
    if (!reddit) throw err;
    return reddit;
  });
  const { posts, comments, months, addAfter } = harvest;

  const known = await store.knownRids([...posts.map((p) => `t3_${p.id}`), ...comments.map((c) => `t1_${c.id}`)]);
  const newPosts = posts.filter((p) => !known.has(`t3_${p.id}`) && !(p.title === "[deleted by user]" && isGone(p.selftext)));
  report.newPosts = newPosts.length;
  const postLabels = newPosts.length ? await classifyPosts(newPosts) : new Map<string, Label>();

  // Hilos: los del período vienen en la cosecha; los viejos, de la base.
  const threads = new Map<string, ThreadInfo & { market: boolean }>();
  for (const p of posts) {
    threads.set(p.id, { title: p.title, month: ym(p.created_utc), flair: p.link_flair_text, market: isMarketThread(p.title, p.selftext) });
  }
  const missing = [...new Set(comments.map(threadOf))].filter((t) => !threads.has(t));
  const stored = missing.length ? await store.threadInfo(missing) : new Map();
  for (const [id, t] of stored) threads.set(id, { title: t.title, month: t.month, flair: t.flair, market: isMarketThread(t.title, t.body) });

  const candidates = comments.filter((c) => isCandidateComment({ body: c.body, author: c.author }, !!threads.get(threadOf(c))?.market));
  const newComments = candidates.filter((c) => !known.has(`t1_${c.id}`));
  report.newComments = newComments.length;
  const parents = new Map(comments.map((c) => [c.id, c.body]));
  const commentLabels = newComments.length ? await classifyComments(newComments, threads, parents) : new Map<string, Label>();

  const docs: CharruaText[] = [];
  for (const p of newPosts) {
    const k = postLabels.get(p.id);
    if (k) docs.push(postDoc(p, k));
  }
  for (const c of newComments) {
    const k = commentLabels.get(c.id);
    if (k) docs.push(commentDoc(c, k, threads.get(threadOf(c))?.title || ""));
  }
  report.classified = docs.length;
  const unlabelled = [...newPosts.filter((p) => !postLabels.has(p.id)), ...newComments.filter((c) => !commentLabels.has(c.id))];
  report.failed = unlabelled.length;
  if (docs.length) await store.upsertTexts(docs);

  // Filas mensuales de los meses cosechados, recalculadas desde el mes completo. Un mes que Arctic
  // Shift devolvió vacío no pisa lo guardado: vacío es "no contestó", no "nadie escribió". Tampoco
  // uno con menos comentarios que los ya contados con Reddit: Arctic volvió, pero todavía sin eso, así
  // que se le suma lo posterior a lo contado.
  const classifiedIds = new Set([...known, ...docs.map((d) => d.rid)]);
  const merged = new Map(state.months.map((r) => [r.m, r]));
  const rebuilt = new Set<string>();
  let redditSince = addAfter == null ? undefined : state.redditSince ?? addAfter;
  for (const m of months) {
    const stored = merged.get(m);
    const behindReddit =
      addAfter == null &&
      state.redditSince != null &&
      m >= ym(state.redditSince) &&
      comments.filter((c) => ym(c.created_utc) === m).length < (stored?.comments ?? 0);
    if (behindReddit) redditSince = state.redditSince;
    const after = behindReddit ? state.coveredTo : addAfter;
    const counted = (x: { created_utc: number }) => ym(x.created_utc) === m && x.created_utc > (after ?? 0);
    const mp = posts.filter(counted);
    const mc = comments.filter(counted);
    if (stored && !mp.length && !mc.length) continue;
    const lex = lexCounts(mc.map((c) => c.body));
    const cand = candidates.filter(counted);
    const row: MonthRow = {
      m,
      posts: mp.length,
      comments: mc.length,
      candidates: cand.length,
      classified: cand.filter((c) => classifiedIds.has(`t1_${c.id}`)).length,
      lex: lex.counts,
      lexN: lex.n,
    };
    merged.set(m, after == null ? row : addRows(stored, row));
    if (after == null) rebuilt.add(m);
  }

  // Votos y borrados de lo reciente: lo borrado hoy en Reddit deja de mostrarse.
  const recent = await store.recentRids(new Date(now.getTime() - 30 * DAY));
  const live = recent.length ? await fetchInfoLive(recent) : null;
  if (live) report.live = await store.applyLive(live);

  // Lo contado sólo retrocede si el mes de la marca se rehízo entero. Si esa fila quedó como estaba
  // (Arctic la devolvió vacía, o con menos que Reddit), bajar la marca la contaría dos veces.
  const newest = [...posts, ...comments].reduce((t, x) => Math.max(t, x.created_utc), 0);
  let coveredTo: number | undefined = newest || state.coveredTo;
  if (state.coveredTo != null) {
    if (!rebuilt.has(ym(state.coveredTo))) coveredTo = Math.max(newest, state.coveredTo);
  } else if ([...merged.keys()].some((m) => m > ym(newest))) coveredTo = undefined;
  return {
    months: [...merged.values()].sort((a, b) => (a.m < b.m ? -1 : 1)),
    seededAt: state.seededAt,
    lastRunAt: now.toISOString(),
    coveredTo,
    redditSince,
    retryFrom: unlabelled.length ? Math.min(...unlabelled.map((x) => x.created_utc)) : undefined,
  };
}

export async function runRefresh(
  opts: { seedDir?: string; authorsFile?: string; now?: Date; dryRun?: boolean } = {}
): Promise<RefreshReport> {
  const now = opts.now ?? new Date();
  const report: RefreshReport = {
    mode: opts.authorsFile ? "authors" : opts.seedDir ? "seed" : "daily",
    newPosts: 0,
    newComments: 0,
    classified: 0,
    failed: 0,
    live: 0,
    texts: 0,
    wrote: false,
  };
  await store.ensureIndexes();

  let state: HarvestState;
  if (opts.authorsFile) {
    const stored = await store.loadState();
    if (!stored) throw new Error("sin estado en charruadevssnapshots: sembrar primero con --seed <dir>");
    state = stored;
    report.classified = await importAuthors(opts.authorsFile);
  } else if (opts.seedDir) {
    const seeded = await importSeed(opts.seedDir);
    state = { ...seeded.state, seededAt: now.toISOString() };
    report.classified = seeded.texts;
  } else {
    const stored = await store.loadState();
    if (!stored) throw new Error("sin estado en charruadevssnapshots: sembrar primero con --seed <dir>");
    try {
      state = await daily(stored, now, report);
    } catch (err) {
      if (!(err instanceof ArcticUnavailableError) || !outageTolerated(stored.lastRunAt, now)) throw err;
      report.sourceDown = true;
      report.reason = `${err.message}; se conserva lo publicado (última corrida buena: ${stored.lastRunAt})`;
      return report;
    }
  }

  const [rows, quotePool, previous, freshFred] = await Promise.all([
    store.loadAnalyzeRows(),
    store.loadQuotePool(new Date(now.getTime() - 365 * DAY)),
    store.storedSnapshotTexts(),
    fetchFred(),
  ]);
  const fred = freshFred ?? (await store.loadStoredFred());
  const snapshot = buildSnapshot({ rows, months: state.months, quotePool, fred, validation: VALIDATION, now, model: CLASSIFIER_MODEL });
  report.texts = snapshot.corpus.texts;

  if (opts.dryRun) {
    report.reason = "dry-run";
    return report;
  }
  await store.saveState(state);
  if (isThin(snapshot.corpus.texts, previous)) {
    report.reason = `corrida flaca: ${snapshot.corpus.texts} textos contra ${previous} guardados`;
    return report;
  }
  await store.saveSnapshot(snapshot);
  report.wrote = true;
  return report;
}
