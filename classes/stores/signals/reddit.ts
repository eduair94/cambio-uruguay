// Signal for /tiendas-online-uruguay: how often a store is actually mentioned on r/uruguay and
// r/montevideo, read from Arctic Shift (arctic-shift.photon-reddit.com) — a public Reddit archive
// that keeps what got deleted later, the same source classes/charruadevs/harvest.ts already reads.
//
// **Reddit sin personas, por diseño:** no type here has a field for a Reddit username, and the only
// things this feature publishes (`RedditSignal`) are counts, years, thread titles and links — never an
// author, never a quoted comment body. What is persisted per store (`StoredRedditMention`) is metadata
// only. `RedditMention.text` exists ONLY so Task 7's classifier can read a newly fetched title/body
// once, in memory; `mergeStoredMentions` rebuilds every stored row field by field, so the text never
// reaches a document. The shared listing below holds a few days of titles/bodies in memory for the
// length of one run, for the same local filter, and is never stored either; its `fields=` lists never
// ask for `author`.
//
// Why every row is re-filtered locally: Arctic Shift's own `query=`/`body=` search is a loose keyword
// match, the listing is no match at all, and several store names are common Spanish words ("Divino",
// "Ta-Ta", "El Dorado"...) that need the registry's `redditMatch` disambiguator re-checked against
// the ACTUAL normalized title+text before a hit counts — the same guard classes/stores/registry.ts
// documents and tests/stores/registry.test.ts already exercises for those regexes (`mentionMatches`).
//
// **Two ways to read, by what Arctic Shift still answers.** Measured on 2026-09-16:
//   * an expensive search does not come back as a 429 but as HTTP 422 (or sometimes a 200) with
//     `{"error":"Timeout. Maybe slow down a bit"}`;
//   * on r/uruguay a comments search over one month and a posts `query=` search over three months
//     already timed out, while 14–21-day comment windows and 30-day post windows answered;
//   * one answer is at most `limit=100` rows;
//   * `after` and `before` are both EXCLUSIVE (a row created exactly at `after` is not returned).
// And on 2026-12-09, after a week in which every r/uruguay full-text search timed out: a comments
// `body=` search answers over 7 days and times out over 15 or more, a posts `query=` search answers
// over 7 days and times out over 30; the same listing WITHOUT any text (`posts/search` and
// `comments/search` with only subreddit, after, before) always answers, fast. r/uruguay has ~50 posts
// and ~300 comments a day, so one day of it is ~5 calls of 100 rows.
//
//   * **Incremental runs (backfill done) read ONE shared listing** (`fetchRedditListing`): both
//     subreddits, posts and comments, once per run for every such store, from the oldest
//     `checkedUntilUtc` among them (a day earlier, `INCREMENTAL_OVERLAP_SECONDS`: late-archived rows
//     land there) up to now, in 7-day slices. Each store then filters it locally
//     (`fetchRedditIncrement` with the listing) — the call count no longer grows with the number of
//     stores, and none of it depends on full-text search. The span is capped at
//     `STORE_REDDIT_LISTING_MAX_DAYS` (45 days, ~180 calls): a store whose cursor is older than that
//     reads the part before the cap with the search path below, and the listing for the rest.
//   * **The 24-month backfill keeps the per-store text search**, in windows (posts every 6 months,
//     comments every 3), paginating each window: listing two years of r/uruguay would be ~4,000
//     calls per run. A window that keeps timing out is split in halves down to 7 days
//     (`MIN_SPLIT_SECONDS`; parts never shorter than 3.5 days), and the window sizes that timed out
//     and answered are remembered for the rest of the process so the next window and the next store
//     do not pay the same retries again.
// Any failure other than a search timeout that survives the retries (429, 5xx, network) or a
// rejected query stops that store's reading — or the listing — for the run instead: splitting does
// not fix an outage. Every HTTP call, listing included, spends one unit of the run's budget; when it
// runs out a store keeps what it completed and continues next run. `probeArcticSearch` lets the job
// skip the search-dependent stores when full-text search is down, while the listing goes on.
//
// The delays are env knobs read at call time (not bare constants) purely so tests don't wait tens of
// real seconds — the same pattern classes/stores/signals/age.ts (`STORES_AGE_RETRY_MS`) uses. They
// pace listing calls exactly like search calls.
import type { StoreEntry } from "../types";
import { storeNorm } from "../registry";
import { fetchInfoLive } from "../../reddit";

/** What is persisted per mention: no text, no author. */
export interface StoredRedditMention {
  id: string;
  kind: "post" | "comment";
  sub: string;
  createdUtc: number;
  threadId: string;
  title: string | null;
  permalink: string;
  score: number;
}

export interface RedditMention extends StoredRedditMention {
  /** Raw title+selftext (posts) or body (comments) — in-memory only, see module header. */
  text: string;
}

export interface RedditSignal {
  mentions: number;
  byYear: Record<string, number>;
  /** Up to 5, posts only — never a comment, which has no title of its own. */
  threads: Array<{ title: string; date: string; url: string; score: number }>;
  /** Filled by Task 7; always `null` here. */
  tone: { complaints: number; recommendations: number; neutral: number; classified: number } | null;
  /** True when the stored mentions reached STORE_REDDIT_MAX_MENTIONS: the figure reads "500 or more". */
  capped: boolean;
  checkedAt: string;
}

/**
 * Where a store's Reddit reading stands, in Unix seconds. While `backfillDone` is false, everything in
 * [backfillStartUtc, backfillNextUtc) has been read; once it is true, everything in
 * [backfillStartUtc, checkedUntilUtc) has.
 */
export interface RedditCursor {
  backfillStartUtc: number;
  backfillNextUtc: number;
  backfillDone: boolean;
  checkedUntilUtc: number;
}

/** A half-open window [afterUtc, beforeUtc) of one kind of Reddit object. */
export interface RedditWindow {
  kind: "post" | "comment";
  afterUtc: number;
  beforeUtc: number;
}

/**
 * Everything one run read from the shared listing (`fetchRedditListing`): every post and comment of
 * both subreddits in [fromUtc, untilUtc), with its text in memory only. `complete` is false when the
 * budget, the deadline or a failure stopped it before `nowUtc`.
 */
export interface RedditListing {
  fromUtc: number;
  untilUtc: number;
  complete: boolean;
  rows: RedditMention[];
}

export const STORE_REDDIT_BACKFILL_MONTHS = 24;
export const STORE_REDDIT_MAX_MENTIONS = 500;
/** The shared listing never reaches further back than this (~180 calls for r/uruguay's volume). */
export const STORE_REDDIT_LISTING_MAX_DAYS = 45;

const BASE = "https://arctic-shift.photon-reddit.com/api";
const UA = "cambio-uruguay/1.0 (+https://cambio-uruguay.com/tiendas-online-uruguay)";
const SUBREDDITS = ["uruguay", "montevideo"] as const;
const KINDS: readonly RedditWindow["kind"][] = ["post", "comment"];

const PAGE_LIMIT = 100;
const POST_WINDOW_MONTHS = 6;
const COMMENT_WINDOW_MONTHS = 3;
const DAY_SECONDS = 86_400;
/** Incremental runs re-read one day before where the last one stopped: late-archived rows land there. */
const INCREMENTAL_OVERLAP_SECONDS = DAY_SECONDS;
/**
 * A failing window shorter than this is not split again: the store stops and resumes next run. 7 days
 * because that is what r/uruguay's full-text search still answered on 2026-12-09 (15 days timed out);
 * with the old 14-day floor the last split (11.5 days) never got below what answers.
 */
const MIN_SPLIT_SECONDS = 7 * DAY_SECONDS;
/** Nothing learned ever cuts a window into parts shorter than this. */
const MIN_PART_SECONDS = MIN_SPLIT_SECONDS / 2;
/** The listing is read in slices, so a run cut short still advances every store as far as a whole slice. */
const LISTING_SLICE_SECONDS = 7 * DAY_SECONDS;
const LISTING_MAX_SECONDS = STORE_REDDIT_LISTING_MAX_DAYS * DAY_SECONDS;
// Arctic Shift's field allowlist: `permalink` is rejected for posts too, so the listing derives it.
const POST_FIELDS = "id,created_utc,title,selftext,score";
const COMMENT_FIELDS = "id,link_id,created_utc,score,body";
// 1 initial attempt + up to 3 retries ("se reintentan hasta 3 veces").
const MAX_ATTEMPTS = 4;

const gapMs = (): number => Number(process.env.STORES_REDDIT_GAP_MS || 4_000);
const retryMs = (): number => Number(process.env.STORES_REDDIT_RETRY_MS || 20_000);

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * True when `text` mentions the store: at least one of `redditTerms` matches as a whole phrase on
 * `storeNorm`-normalized text (word-bounded, so "divino" never matches inside a longer word), AND,
 * when the entry also carries a `redditMatch` disambiguator (common-word store names), that regex
 * ALSO matches the normalized text — a bare term hit is not enough for those.
 */
export function mentionMatches(entry: Pick<StoreEntry, "redditTerms" | "redditMatch">, text: string): boolean {
  const norm = storeNorm(text);
  if (!norm) return false;

  const termHit = entry.redditTerms.some((term) => {
    const normTerm = storeNorm(term);
    if (!normTerm) return false;
    return new RegExp(`\\b${escapeRegExp(normTerm)}\\b`).test(norm);
  });
  if (!termHit) return false;

  if (entry.redditMatch && !entry.redditMatch.test(norm)) return false;
  return true;
}

/**
 * A fingerprint of what decides which mentions a store has: its search terms (normalized, in any
 * order) and its local disambiguator. Mentions stored under another fingerprint were searched or
 * filtered differently, so the profile discards them and the cursor starts over.
 */
export function redditTermsKey(entry: Pick<StoreEntry, "redditTerms" | "redditMatch">): string {
  const terms = [...new Set(entry.redditTerms.map((term) => storeNorm(term)).filter(Boolean))].sort();
  const match = entry.redditMatch ? `/${entry.redditMatch.source}/${entry.redditMatch.flags}` : "";
  return JSON.stringify([terms, match]);
}

/**
 * Folds mentions into the publishable signal: dedupes by `id`, counts by the UTC year of
 * `createdUtc`, and picks up to 5 post threads (never a comment — a comment has no title, only its
 * parent thread does) ordered by score desc then recency desc. Called over the STORED mentions of a
 * store, so `capped` says whether that list hit STORE_REDDIT_MAX_MENTIONS. `now` is accepted for
 * signature parity with other store-signal aggregations (see app/utils/redditSentiment.ts's
 * `aggregateEntitySentiment`); nothing here decays with time — `tone` (Task 7) is what will.
 */
export function summarizeMentions(
  mentions: readonly StoredRedditMention[],
  checkedAt: string,
  now: Date = new Date(),
  capped = false
): RedditSignal {
  void now;

  const byId = new Map<string, StoredRedditMention>();
  for (const mention of mentions) {
    if (!byId.has(mention.id)) byId.set(mention.id, mention);
  }
  const deduped = [...byId.values()];

  const byYear: Record<string, number> = {};
  for (const mention of deduped) {
    const year = String(new Date(mention.createdUtc * 1000).getUTCFullYear());
    byYear[year] = (byYear[year] ?? 0) + 1;
  }

  const threads = deduped
    .filter((mention) => mention.kind === "post")
    .slice()
    .sort((a, b) => b.score - a.score || b.createdUtc - a.createdUtc)
    .slice(0, 5)
    .map((mention) => ({
      title: mention.title ?? "",
      date: new Date(mention.createdUtc * 1000).toISOString().slice(0, 10),
      url: `https://www.reddit.com${mention.permalink}`,
      score: mention.score,
    }));

  return {
    mentions: deduped.length,
    byYear,
    threads,
    tone: null,
    capped,
    checkedAt,
  };
}

/** A stored row rebuilt field by field: whatever else the source object carried (text, author) stays behind. */
function toStored(mention: StoredRedditMention): StoredRedditMention {
  return {
    id: mention.id,
    kind: mention.kind,
    sub: mention.sub,
    createdUtc: mention.createdUtc,
    threadId: mention.threadId,
    title: mention.title,
    permalink: mention.permalink,
    score: mention.score,
  };
}

const isStorable = (value: unknown): value is StoredRedditMention =>
  Boolean(value) &&
  typeof (value as StoredRedditMention).id === "string" &&
  typeof (value as StoredRedditMention).createdUtc === "number";

/**
 * Stored mentions plus a fresh increment: united by `id` (a fresh row wins, it carries the current
 * score), newest first, at most STORE_REDDIT_MAX_MENTIONS. `capped` is true whenever the list is
 * full — not only when this call dropped something — because a full stored list may already have
 * lost older mentions in an earlier run, and the stored list does not remember that.
 */
export function mergeStoredMentions(
  stored: readonly StoredRedditMention[],
  fresh: readonly RedditMention[]
): { mentions: StoredRedditMention[]; capped: boolean } {
  const byId = new Map<string, StoredRedditMention>();
  for (const mention of stored) if (isStorable(mention)) byId.set(mention.id, toStored(mention));
  for (const mention of fresh) if (isStorable(mention)) byId.set(mention.id, toStored(mention));

  const all = [...byId.values()].sort(
    (a, b) => b.createdUtc - a.createdUtc || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
  return { mentions: all.slice(0, STORE_REDDIT_MAX_MENTIONS), capped: all.length >= STORE_REDDIT_MAX_MENTIONS };
}

function addMonthsUtc(utc: number, months: number): number {
  const date = new Date(utc * 1000);
  return Math.floor(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + months,
      date.getUTCDate(),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    ) / 1000
  );
}

/** Contiguous windows of `months` from `fromUtc`, the last one clamped at `toUtc`. */
function monthWindows(kind: RedditWindow["kind"], fromUtc: number, toUtc: number, months: number): RedditWindow[] {
  const windows: RedditWindow[] = [];
  for (let k = 0; ; k++) {
    const afterUtc = addMonthsUtc(fromUtc, k * months);
    if (afterUtc >= toUtc) break;
    windows.push({ kind, afterUtc, beforeUtc: Math.min(addMonthsUtc(fromUtc, (k + 1) * months), toUtc) });
  }
  return windows;
}

/**
 * The windows a run should read, ordered by start (posts first on a tie) so the cursor can advance
 * as far as both kinds are complete:
 *   * no cursor — the backfill starts STORE_REDDIT_BACKFILL_MONTHS before `nowUtc`;
 *   * backfill under way — it continues from `backfillNextUtc`;
 *   * backfill done — one window per kind, from a day before `checkedUntilUtc` to `nowUtc` (with a
 *     shared listing, `fetchRedditIncrement` passes the listing's start as `nowUtc`, so the plan only
 *     covers what the listing does not — usually nothing).
 */
export function planRedditWindows(cursor: RedditCursor | null, nowUtc: number): RedditWindow[] {
  if (cursor && cursor.backfillDone) {
    const afterUtc = cursor.checkedUntilUtc - INCREMENTAL_OVERLAP_SECONDS;
    if (afterUtc >= nowUtc) return [];
    return [
      { kind: "post", afterUtc, beforeUtc: nowUtc },
      { kind: "comment", afterUtc, beforeUtc: nowUtc },
    ];
  }

  const fromUtc = cursor ? cursor.backfillNextUtc : addMonthsUtc(nowUtc, -STORE_REDDIT_BACKFILL_MONTHS);
  return [
    ...monthWindows("post", fromUtc, nowUtc, POST_WINDOW_MONTHS),
    ...monthWindows("comment", fromUtc, nowUtc, COMMENT_WINDOW_MONTHS),
  ].sort((a, b) => a.afterUtc - b.afterUtc || (a.kind === b.kind ? 0 : a.kind === "post" ? -1 : 1));
}

/**
 * Arctic Shift posts/search row → RedditMention, or null when a required field is missing/wrong-typed.
 * A text search answers with the post's own `permalink`; the listing asks for `POST_FIELDS`, where
 * Arctic Shift's allowlist rejects `permalink`, so it is rebuilt from the id — a thread link Reddit
 * itself redirects to the full one.
 */
function toPostMention(raw: unknown, sub: string): RedditMention | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;

  const id = typeof row.id === "string" ? row.id : null;
  const createdUtc = typeof row.created_utc === "number" ? row.created_utc : null;
  if (!id || createdUtc === null) return null;
  const permalink = typeof row.permalink === "string" && row.permalink ? row.permalink : `/r/${sub}/comments/${id}/`;

  const title = typeof row.title === "string" ? row.title : "";
  const selftext = typeof row.selftext === "string" ? row.selftext : "";
  const score = typeof row.score === "number" ? row.score : 0;

  // `row.author` is deliberately never read: no type here has a field for it (see module header).
  return {
    id,
    kind: "post",
    sub,
    createdUtc,
    threadId: id,
    title: title || null,
    permalink,
    score,
    text: [title, selftext].filter(Boolean).join(" "),
  };
}

/**
 * Arctic Shift comments/search row → RedditMention. The `fields=` list this module requests has no
 * `permalink`/`title` (Arctic Shift's field allowlist rejects them for comments), so both are
 * derived: the thread id comes off `link_id` ("t3_<id>" → "<id>"), and the permalink is built from
 * it — good enough for counting, never listed under `threads` (posts only, see summarizeMentions).
 */
function toCommentMention(raw: unknown, sub: string): RedditMention | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;

  const id = typeof row.id === "string" ? row.id : null;
  const linkId = typeof row.link_id === "string" ? row.link_id : null;
  const createdUtc = typeof row.created_utc === "number" ? row.created_utc : null;
  if (!id || !linkId || createdUtc === null) return null;

  const threadId = linkId.startsWith("t3_") ? linkId.slice(3) : linkId;
  const body = typeof row.body === "string" ? row.body : "";
  const score = typeof row.score === "number" ? row.score : 0;

  // `row.author` is deliberately never read: no type here has a field for it (see module header).
  return {
    id,
    kind: "comment",
    sub,
    createdUtc,
    threadId,
    title: null,
    permalink: `/r/${sub}/comments/${threadId}/`,
    score,
    text: body,
  };
}

const toMention = (kind: RedditWindow["kind"], raw: unknown, sub: string): RedditMention | null =>
  kind === "post" ? toPostMention(raw, sub) : toCommentMention(raw, sub);

/** The run-wide call budget, and how many calls this reader has made (it paces from the second one). */
interface CallMeter {
  budget: { calls: number };
  calls: number;
}

/** One store's fetch: the entry, the run-wide budget and what was read so far. */
interface FetchRun extends CallMeter {
  entry: StoreEntry;
  byId: Map<string, RedditMention>;
}

type PageResult =
  | { ok: true; rows: unknown[] }
  | { ok: false; reason: "budget" | "failed" | "fatal"; timeout: boolean; detail: string };

type RangeResult = { ok: true } | { ok: false; coveredUntil: number };

/**
 * For the whole process, per kind and subreddit: the shortest window on which Arctic Shift timed out
 * after every retry, and the longest shorter window that then answered. Once a timeout is known, a
 * later window is cut BEFORE asking — into equal chunks no longer than the window that answered, or in
 * halves while none has — instead of paying four failed calls and a minute of waits again for every
 * store. Equal chunks rather than halves because calendar windows differ by a day or two: halving a
 * 90-day window after a 91-day one failed at 22.8 days gives 22.5-day halves that fail all over again
 * (measured 2026-09-16).
 *
 * What it learns from is deliberately narrow, because a wrong lesson costs every later store:
 *   * only a range's FIRST page says anything about the window size — a second page covers whatever
 *     was left after 100 rows (an hour, a minute) and tells nothing about how long a window can be;
 *   * a timeout counts only on a window of at least MIN_SPLIT_SECONDS: on anything shorter it is load,
 *     not size;
 *   * an answer counts only on a window of at least MIN_PART_SECONDS, and no plan ever cuts a window
 *     into parts shorter than that.
 * Without these, one store whose 2-hour second page timed out and another whose 1-hour second page
 * answered made the next store spend 298 of 300 calls on 1-hour chunks (review probe, 2026-09-16).
 */
const spanMemory = new Map<string, { failing: number; working: number }>();

function rememberTimeout(key: string, span: number): void {
  if (span < MIN_SPLIT_SECONDS) return;
  const memory = spanMemory.get(key) ?? { failing: Number.POSITIVE_INFINITY, working: 0 };
  memory.failing = Math.min(memory.failing, span);
  if (memory.working >= memory.failing) memory.working = 0;
  spanMemory.set(key, memory);
}

function rememberAnswer(key: string, span: number): void {
  if (span < MIN_PART_SECONDS) return;
  const memory = spanMemory.get(key);
  if (memory && span < memory.failing) memory.working = Math.max(memory.working, span);
}

/** How many equal parts to ask `span` in, from what this process learned; 1 = ask it whole. */
function plannedParts(key: string, span: number): number {
  const memory = spanMemory.get(key);
  if (!memory || span < MIN_SPLIT_SECONDS) return 1;
  let parts = 1;
  if (memory.working > 0) parts = span > memory.working ? Math.ceil(span / memory.working) : 1;
  else if (span >= memory.failing) parts = 2;
  // Never parts shorter than MIN_PART_SECONDS (a window of MIN_SPLIT_SECONDS or more allows at least 2).
  return Math.min(parts, Math.floor(span / MIN_PART_SECONDS));
}

/** `[fromUtc, beforeUtc)` as Arctic Shift parameters: its `after` is exclusive, so it gets `fromUtc - 1`. */
const rangeParams = (fromUtc: number, beforeUtc: number): string =>
  `after=${fromUtc - 1}&before=${beforeUtc}&sort=asc&limit=${PAGE_LIMIT}`;

/** One store term's full-text search (the backfill path). */
function searchUrl(kind: RedditWindow["kind"], sub: string, term: string, fromUtc: number, beforeUtc: number): string {
  const encodedTerm = encodeURIComponent(term);
  const range = rangeParams(fromUtc, beforeUtc);
  return kind === "post"
    ? `${BASE}/posts/search?subreddit=${sub}&query=${encodedTerm}&${range}`
    : `${BASE}/comments/search?subreddit=${sub}&body=${encodedTerm}&${range}&fields=${COMMENT_FIELDS}`;
}

/** Every post or comment of a subreddit, no text filter (the shared listing): cheap, and answers when search does not. */
function listingUrl(kind: RedditWindow["kind"], sub: string, fromUtc: number, beforeUtc: number): string {
  const range = rangeParams(fromUtc, beforeUtc);
  return kind === "post"
    ? `${BASE}/posts/search?subreddit=${sub}&${range}&fields=${POST_FIELDS}`
    : `${BASE}/comments/search?subreddit=${sub}&${range}&fields=${COMMENT_FIELDS}`;
}

/** A common store name: the probe needs a real full-text query, not an empty one Arctic Shift answers cheaply. */
const PROBE_TERM = "temu";

/**
 * One cheap full-text question to Arctic Shift before a run spends a store's budget: a posts search
 * on r/uruguay over the SHORTEST window the job ever splits down to (`MIN_SPLIT_SECONDS`), so "up"
 * means the job's own calls can succeed too. One retry, never the job's four attempts. Never throws.
 *
 * Why it exists: from 2026-12-04 Arctic Shift answered every r/uruguay full-text search with its own
 * `{"error":"Timeout. Maybe slow down a bit"}` in about a second — from the VPS AND from a
 * residential IP (measured 2026-12-08), so neither a proxy nor slower pacing helps — while searches
 * without text still answer. The nightly `--reddit-only` run burned ~40 minutes of retries on ten
 * stores and exited 1 every night.
 *
 * It only speaks for the search: when it fails, the job skips the stores that need search this run
 * (`needsRedditSearch`: the backfill, or a cursor older than the listing) and still reads the
 * shared listing for the rest. On 2026-12-09 this 7-day question answered while 15 days did not.
 */
export async function probeArcticSearch(nowUtc: number): Promise<{ ok: boolean; detail: string }> {
  const url = searchUrl("post", SUBREDDITS[0], PROBE_TERM, nowUtc - MIN_SPLIT_SECONDS, nowUtc);
  let detail = "";
  for (let attempt = 1; attempt <= 2; attempt++) {
    if (attempt > 1) await sleep(retryMs());
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) });
      const text = await res.text();
      detail = `HTTP ${res.status} ${text.replace(/\s+/g, " ").slice(0, 160)}`.trim();
      let body: { data?: unknown; error?: unknown } | undefined;
      try {
        body = JSON.parse(text) as { data?: unknown; error?: unknown };
      } catch {
        body = undefined;
      }
      if (res.ok && body && body.error == null && Array.isArray(body.data)) return { ok: true, detail };
    } catch (error) {
      detail = `red: ${(error as Error)?.message || error}`;
    }
  }
  return { ok: false, detail };
}

/**
 * One Arctic Shift page, paced and retried. A network error, a 429/5xx, an unreadable body, or
 * Arctic Shift's own timeout error (whatever the status: it arrives as 422 and as 200) is retried up
 * to 3 times; any other error fails at once (`fatal`: the query itself is wrong, retrying or splitting
 * would not help). Every HTTP call spends one unit of `budget.calls`, retries included. `timeout` says
 * whether the LAST failed attempt was a timeout, and `detail` what it was, for the log.
 */
async function fetchPage(run: CallMeter, url: string): Promise<PageResult> {
  let timeout = false;
  let detail = "";
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (run.budget.calls <= 0) return { ok: false, reason: "budget", timeout, detail: "sin presupuesto" };
    if (attempt > 1) await sleep(retryMs());
    else if (run.calls > 0) await sleep(gapMs());
    run.budget.calls--;
    run.calls++;

    let res: Response | undefined;
    try {
      // Item 7: undici's own fetch has no default timeout (300s per its own docs), which meant a
      // hung Arctic Shift request never counted against `MAX_ATTEMPTS`' own timing budget at all —
      // it just sat there. 60s comfortably covers a real answer (attempts already retry on a slow
      // 422 timeout response) while bounding how long ONE call can block the run.
      res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(60_000) });
    } catch (fetchError) {
      res = undefined;
      detail = `red: ${(fetchError as Error)?.message || fetchError}`;
    }
    if (!res) {
      timeout = false;
      continue;
    }

    let text = "";
    let body: { data?: unknown; error?: unknown } | undefined;
    try {
      text = await res.text();
      body = (JSON.parse(text) ?? {}) as { data?: unknown; error?: unknown };
    } catch {
      body = undefined;
    }
    const error = typeof body?.error === "string" ? body.error : null;
    detail = `HTTP ${res.status} ${text.replace(/\s+/g, " ").slice(0, 160)}`.trim();

    if (error !== null && /timeout|slow down/i.test(error)) {
      timeout = true;
      continue;
    }
    if (res.status === 429 || res.status >= 500) {
      timeout = false;
      continue;
    }
    if (!res.ok || error !== null) return { ok: false, reason: "fatal", timeout: false, detail };
    if (!body) {
      timeout = false;
      continue;
    }
    return { ok: true, rows: Array.isArray(body.data) ? body.data : [] };
  }
  return { ok: false, reason: "failed", timeout, detail };
}

/** `[fromUtc, beforeUtc)` as `parts` contiguous equal ranges, read in order; stops at the first failure. */
async function splitRange(
  run: FetchRun,
  kind: RedditWindow["kind"],
  sub: string,
  term: string,
  fromUtc: number,
  beforeUtc: number,
  parts: number
): Promise<RangeResult> {
  const span = beforeUtc - fromUtc;
  for (let k = 0; k < parts; k++) {
    const partFrom = fromUtc + Math.floor((k * span) / parts);
    const partBefore = k === parts - 1 ? beforeUtc : fromUtc + Math.floor(((k + 1) * span) / parts);
    const result = await fetchRange(run, kind, sub, term, partFrom, partBefore);
    if (!result.ok) return result;
  }
  return { ok: true };
}

type PagesResult =
  | { ok: true }
  | { ok: false; from: number; firstPage: boolean; page: Extract<PageResult, { ok: false }> };

/**
 * Every row of one query within `[fromUtc, beforeUtc)`, paginated — shared by the per-store search
 * and the listing. A full page asks for the next one starting AT its last row's second (so a row
 * sharing that second is not skipped; the repeated ones are dropped by id), and a full page with
 * nothing new moves one second past it so the loop always ends. `onRow` sees each row once.
 *
 * On failure, `from` is how far the range is complete (sorted ascending, everything before the page
 * that failed was already read), and `firstPage` whether it was the range's first page.
 */
async function readPages(
  meter: CallMeter,
  urlFrom: (fromUtc: number) => string,
  fromUtc: number,
  beforeUtc: number,
  onRow: (raw: unknown) => void
): Promise<PagesResult> {
  const seen = new Set<string>();
  let from = fromUtc;
  for (;;) {
    const page = await fetchPage(meter, urlFrom(from));
    // `=== false`, not `!page.ok`: TypeScript 4.9 does not narrow the union on a negated boolean.
    if (page.ok === false) return { ok: false, from, firstPage: from === fromUtc, page };

    let fresh = 0;
    let lastCreated: number | null = null;
    for (const raw of page.rows) {
      const row = (raw ?? {}) as { id?: unknown; created_utc?: unknown };
      if (typeof row.created_utc === "number") lastCreated = row.created_utc;
      if (typeof row.id === "string" && !seen.has(row.id)) {
        seen.add(row.id);
        fresh++;
        onRow(raw);
      }
    }

    if (page.rows.length < PAGE_LIMIT || lastCreated === null) return { ok: true };
    from = fresh > 0 ? Math.max(from, lastCreated) : Math.max(from, lastCreated) + 1;
    if (from >= beforeUtc) return { ok: true };
  }
}

/**
 * Every row of one term in one subreddit within `[fromUtc, beforeUtc)` (`readPages`), cut into parts
 * first when this process already learned that the span times out. Matching mentions go into
 * `run.byId`. A timeout that survives the retries splits the rest of the range in halves while it is
 * at least MIN_SPLIT_SECONDS long.
 *
 * On failure, `coveredUntil` is how far this range is complete.
 */
async function fetchRange(
  run: FetchRun,
  kind: RedditWindow["kind"],
  sub: string,
  term: string,
  fromUtc: number,
  beforeUtc: number
): Promise<RangeResult> {
  const learnKey = `${kind}:${sub}`;
  const parts = plannedParts(learnKey, beforeUtc - fromUtc);
  if (parts > 1) return splitRange(run, kind, sub, term, fromUtc, beforeUtc, parts);

  const result = await readPages(
    run,
    (from) => searchUrl(kind, sub, term, from, beforeUtc),
    fromUtc,
    beforeUtc,
    (raw) => {
      const mention = toMention(kind, raw, sub);
      if (mention && mentionMatches(run.entry, mention.text)) run.byId.set(mention.id, mention);
    }
  );
  if (result.ok === true || !result.firstPage) rememberAnswer(learnKey, beforeUtc - fromUtc);
  if (result.ok === true) return { ok: true };

  const { from, page } = result;
  const span = beforeUtc - from;
  if (page.reason === "failed" && page.timeout) {
    if (result.firstPage) rememberTimeout(learnKey, span);
    if (span >= MIN_SPLIT_SECONDS) return splitRange(run, kind, sub, term, from, beforeUtc, 2);
  } else if (page.reason !== "budget") {
    // A rejected query, or an outage that outlasted the retries: this store stops reading Reddit
    // for the run, and the log says which query it was so a bad term can be found.
    console.warn(`[tiendas] reddit ${run.entry.key} r/${sub} ${kind} "${term}": ${page.detail}`);
  }
  return { ok: false, coveredUntil: from };
}

/**
 * Where this run's shared listing starts, given the cursors of the stores it reads: a day before the
 * oldest `checkedUntilUtc` among those whose backfill is done, but never more than
 * STORE_REDDIT_LISTING_MAX_DAYS before `nowUtc`. `null` when no store has finished its backfill (the
 * listing would serve nobody).
 */
export function planRedditListing(cursors: readonly (RedditCursor | null)[], nowUtc: number): number | null {
  const starts = cursors
    .filter((cursor): cursor is RedditCursor => Boolean(cursor && cursor.backfillDone))
    .map((cursor) => cursor.checkedUntilUtc - INCREMENTAL_OVERLAP_SECONDS);
  if (!starts.length) return null;
  return Math.min(nowUtc, Math.max(Math.min(...starts), nowUtc - LISTING_MAX_SECONDS));
}

/**
 * Whether a store's next read needs full-text search: always during the backfill, and for a finished
 * store when there is no listing this run or its cursor is older than where the listing starts (the
 * part before the cap). Everything else comes out of the shared listing.
 */
export function needsRedditSearch(cursor: RedditCursor | null, listingFromUtc: number | null): boolean {
  if (!cursor || !cursor.backfillDone) return true;
  return listingFromUtc === null || cursor.checkedUntilUtc - INCREMENTAL_OVERLAP_SECONDS < listingFromUtc;
}

/**
 * The shared listing: every post and comment of r/uruguay and r/montevideo in `[fromUtc, nowUtc)`,
 * no text filter, read ONCE per run for every store whose backfill is done (see the module header).
 * Slices of LISTING_SLICE_SECONDS, each read whole (both kinds, both subreddits) before the next; the
 * budget, the deadline or a failure stops it at the last whole slice. Paced, retried and budgeted
 * exactly like the search (`fetchPage`).
 *
 * `undefined` when not even the first slice could be read: Arctic Shift itself is not answering, or
 * there was no budget or time left.
 */
export async function fetchRedditListing(
  fromUtc: number,
  nowUtc: number,
  budget: { calls: number },
  deadlineAt?: number
): Promise<RedditListing | undefined> {
  const meter: CallMeter = { budget, calls: 0 };
  const rows: RedditMention[] = [];
  let untilUtc = fromUtc;

  const result = (complete: boolean): RedditListing | undefined =>
    complete || untilUtc > fromUtc ? { fromUtc, untilUtc, complete, rows } : undefined;

  for (let sliceFrom = fromUtc; sliceFrom < nowUtc; sliceFrom += LISTING_SLICE_SECONDS) {
    const sliceBefore = Math.min(sliceFrom + LISTING_SLICE_SECONDS, nowUtc);
    const slice: RedditMention[] = [];
    for (const kind of KINDS) {
      for (const sub of SUBREDDITS) {
        if (deadlineAt !== undefined && Date.now() >= deadlineAt) return result(false);
        const read = await readPages(
          meter,
          (from) => listingUrl(kind, sub, from, sliceBefore),
          sliceFrom,
          sliceBefore,
          (raw) => {
            const mention = toMention(kind, raw, sub);
            if (mention) slice.push(mention);
          }
        );
        if (read.ok === false) {
          if (read.page.reason !== "budget") {
            console.warn(`[tiendas] reddit listado r/${sub} ${kind}: ${read.page.detail}`);
          }
          return result(false);
        }
      }
    }
    rows.push(...slice);
    untilUtc = sliceBefore;
  }
  return result(true);
}

/** What a run learned before reading any store: its shared listing, and whether text search answers. */
export interface RedditRunSources {
  /** Where the listing starts (`planRedditListing`), or null when no store needed one. */
  listingFromUtc: number | null;
  /** The listing itself; `undefined` when none was planned or Arctic Shift did not answer it. */
  listing: RedditListing | undefined;
  /** False when `probeArcticSearch` failed; true when it answered or no store needed search. */
  searchUp: boolean;
  /** `probeArcticSearch`'s detail when it was asked, for the log. */
  searchDetail: string | null;
}

/**
 * Everything a run asks Arctic Shift once, before its first store: the shared listing for the stores
 * whose backfill is done (from their `cursors`), and — only if some store still needs text search —
 * the search probe. The two are independent on purpose: since 2026-12-04 full-text search times out
 * while the listing answers, and a failed probe must not stop the listing (nor the reverse).
 */
export async function prepareRedditRun(
  cursors: readonly (RedditCursor | null)[],
  nowUtc: number,
  budget: { calls: number },
  deadlineAt?: number
): Promise<RedditRunSources> {
  const listingFromUtc = planRedditListing(cursors, nowUtc);
  const listing =
    listingFromUtc === null ? undefined : await fetchRedditListing(listingFromUtc, nowUtc, budget, deadlineAt);
  const probe = cursors.some((cursor) => needsRedditSearch(cursor, listingFromUtc))
    ? await probeArcticSearch(nowUtc)
    : null;
  return { listingFromUtc, listing, searchUp: probe ? probe.ok : true, searchDetail: probe ? probe.detail : null };
}

/**
 * Whether this run can read a store's Reddit at all: one that needs text search waits while search is
 * down; one the listing covers waits while the listing could not be read, or stopped short before
 * this store's own cursor (2026-12-11: one stale cursor started the listing 45 days back, Arctic
 * Shift timed out two weeks in, and every store already read up to yesterday "did not advance", so
 * the sources-down guard exited 1 although nothing of ours had failed). Either way its stored
 * mentions, cursor and signal stay as they were, and the next run asks again.
 */
export function canReadReddit(cursor: RedditCursor | null, sources: RedditRunSources): boolean {
  if (needsRedditSearch(cursor, sources.listingFromUtc)) return sources.searchUp;
  const { listing } = sources;
  if (!listing) return false;
  return listing.complete || listing.untilUtc > cursor!.checkedUntilUtc;
}

/**
 * Reads the next stretch of r/uruguay and r/montevideo for one store, from `cursor` (null: never read)
 * up to `nowUtc`, spending `budget.calls` (shared by the whole run, decremented in place).
 *
 * With a `listing` and a finished backfill, the store is read out of the listing instead — no call at
 * all — after a search for whatever lies before the listing's start (a cursor older than the cap);
 * the cursor then ends where the listing does (`listing.untilUtc`, its run's start when complete).
 *
 *   * `complete: true` — every planned window was read; the cursor ends at `nowUtc` (or at the end of
 *     the listing).
 *   * `complete: false` — the budget ran out, a window kept timing out below the 7-day floor, a query
 *     failed some other way after its retries (rejected, 429/5xx, network; logged), or the listing
 *     itself stopped short. The cursor stops at the last point both kinds are complete (never
 *     beyond), and only mentions before it are returned; the rest is read again next run.
 *   * `undefined` — nothing got completed at all (Arctic Shift did not answer, or the budget was
 *     already spent): the caller keeps the stored mentions, cursor and signal exactly as they were.
 *
 * `mentions` carry their raw `text`, for the tone classifier only; they are never stored as they are.
 */
export async function fetchRedditIncrement(
  entry: StoreEntry,
  cursor: RedditCursor | null,
  nowUtc: number,
  budget: { calls: number },
  /** Wall-clock epoch ms (`Date.now()`), item 7: `--reddit-only`'s per-run minute cap
   * (`STORES_REDDIT_MAX_MINUTES`) previously was only checked BETWEEN stores in
   * sync_store_profiles.ts, so a single slow store — one that keeps timing out and splitting
   * windows, each retry paying up to `MAX_ATTEMPTS` × (60s timeout + retry wait) — could run the
   * whole mode well past its deadline before the caller ever got a chance to check it again.
   * Checked before every query below; `undefined` means no deadline (the weekly `full` run, which
   * has no per-run minute cap). */
  deadlineAt?: number,
  /** This run's shared listing (`fetchRedditListing`), if one was read. Ignored while backfilling. */
  listing?: RedditListing
): Promise<{ mentions: RedditMention[]; cursor: RedditCursor; complete: boolean } | undefined> {
  const backfilling = !cursor || !cursor.backfillDone;
  const backfillStartUtc = cursor ? cursor.backfillStartUtc : addMonthsUtc(nowUtc, -STORE_REDDIT_BACKFILL_MONTHS);
  const coveredBefore = !cursor ? backfillStartUtc : cursor.backfillDone ? cursor.checkedUntilUtc : cursor.backfillNextUtc;

  const cursorAt = (coveredUntil: number, complete: boolean): RedditCursor =>
    backfilling
      ? { backfillStartUtc, backfillNextUtc: coveredUntil, backfillDone: complete, checkedUntilUtc: coveredUntil }
      : { backfillStartUtc, backfillNextUtc: cursor!.backfillNextUtc, backfillDone: true, checkedUntilUtc: coveredUntil };

  if (!entry.redditTerms.length) {
    const coveredUntil = Math.max(coveredBefore, nowUtc);
    return { mentions: [], cursor: cursorAt(coveredUntil, true), complete: true };
  }

  const fromListing = backfilling ? undefined : listing;
  // With a listing, search only covers what lies before it — usually nothing.
  const searchUntil = fromListing ? Math.min(fromListing.fromUtc, nowUtc) : nowUtc;
  const windows = planRedditWindows(cursor, searchUntil);
  const planStart = windows.length ? windows[0]!.afterUtc : searchUntil;
  const doneUntil: Record<RedditWindow["kind"], number> = { post: planStart, comment: planStart };
  const run: FetchRun = { entry, budget, calls: 0, byId: new Map() };
  const queries = SUBREDDITS.flatMap((sub) => entry.redditTerms.map((term) => ({ sub, term })));

  let complete = true;
  windows: for (const window of windows) {
    for (let i = 0; i < queries.length; i++) {
      if (deadlineAt !== undefined && Date.now() >= deadlineAt) {
        // The deadline is already past: stop before starting another query. Whatever call is
        // already in flight (there is none here — this check runs BEFORE fetchRange) always
        // finishes; this only stops the NEXT one.
        doneUntil[window.kind] = window.afterUtc;
        complete = false;
        break windows;
      }
      const { sub, term } = queries[i]!;
      const result = await fetchRange(run, window.kind, sub, term, window.afterUtc, window.beforeUtc);
      if (result.ok === false) {
        // Queries after this one never ran, so the window is only as complete as its start — unless
        // this was its last query, whose own partial progress then counts.
        doneUntil[window.kind] = i === queries.length - 1 ? result.coveredUntil : window.afterUtc;
        complete = false;
        break windows;
      }
    }
    doneUntil[window.kind] = window.beforeUtc;
  }

  let reachedUtc = complete ? searchUntil : Math.min(doneUntil.post, doneUntil.comment);
  if (complete && fromListing) {
    // Search (if any) reached the listing's start: the rest is a local filter over the listing, from
    // where this store's own read begins (a day before its cursor) to where the listing stopped.
    const readFrom = Math.max(cursor!.checkedUntilUtc - INCREMENTAL_OVERLAP_SECONDS, fromListing.fromUtc);
    for (const row of fromListing.rows) {
      if (row.createdUtc < readFrom || row.createdUtc >= fromListing.untilUtc) continue;
      if (mentionMatches(entry, row.text)) run.byId.set(row.id, row);
    }
    reachedUtc = fromListing.untilUtc;
    complete = fromListing.complete;
  }

  const coveredUntil = Math.max(coveredBefore, reachedUtc);
  if (!complete && coveredUntil <= coveredBefore) return undefined;

  const mentions = [...run.byId.values()].filter((mention) => complete || mention.createdUtc < coveredUntil);
  return { mentions, cursor: cursorAt(coveredUntil, complete), complete };
}

/** `/r/<sub>/comments/<id>/...` -> `<id>`, or null when a permalink doesn't look like a thread link. */
function threadIdFromPermalink(url: string): string | null {
  const match = /\/comments\/([a-z0-9]+)\//i.exec(url);
  return match ? match[1]! : null;
}

/**
 * Item 5 (final review): re-checks the handful of published thread links against Reddit's own live
 * `/api/info` right before they are stored. Arctic Shift is an archive that keeps what got deleted,
 * so a post `summarizeMentions` picked as one of the top 5 by score can be one a moderator removed —
 * or the author deleted — long after it was archived; republishing its title points a reader at a
 * dead/removed thread and prints a score Reddit itself no longer shows anyone.
 *
 * `classes/reddit.ts`'s `fetchInfoLive` is Reddit's own OAuth API (a different source from Arctic
 * Shift entirely), and it returns `null` only when it could not be reached at all — no credentials
 * configured, or every attempt failed — the same failure shape `fetchPostsByIdsOrNull` uses. On that
 * `null` this fails CLOSED: no title is published this run (an empty list) rather than risk
 * republishing a thread that may since have been removed; the mention COUNT
 * (`RedditSignal.mentions`/`byYear`) is untouched by this — only these up-to-5 links are re-checked.
 *
 * A thread `/api/info` did not return at all, or returned with `removed_by_category` set or a
 * `[removed]`/`[deleted]` body/selftext, is dropped. Every surviving thread's `score` is replaced
 * with the CURRENT vote count `/api/info` just answered — never Arctic Shift's archived one, which
 * can be years stale.
 */
export async function verifyLiveThreads(
  threads: readonly RedditSignal["threads"][number][]
): Promise<RedditSignal["threads"]> {
  if (!threads.length) return [];

  const withIds = threads
    .map((thread) => ({ thread, id: threadIdFromPermalink(thread.url) }))
    .filter((row): row is { thread: RedditSignal["threads"][number]; id: string } => Boolean(row.id));
  if (!withIds.length) return [];

  const fullnames = withIds.map((row) => `t3_${row.id}`);
  const live = await fetchInfoLive(fullnames);
  if (!live) {
    // Item D (fix round F2): this used to fail closed silently — a missing REDDIT_CLIENT_ID/
    // REDDIT_CLIENT_SECRET, or Reddit's own API being down, produced the exact same empty list as
    // "every thread turned out to be removed", with nothing in the log to tell the two apart.
    console.warn(
      "[tiendas] reddit verifyLiveThreads: fetchInfoLive no respondió (sin credenciales " +
        "REDDIT_CLIENT_ID/REDDIT_CLIENT_SECRET, o Reddit caído) — no se publican hilos esta corrida"
    );
    return [];
  }

  const kept: RedditSignal["threads"] = [];
  for (let i = 0; i < withIds.length; i++) {
    const info = live.get(fullnames[i]!);
    if (!info || info.gone) continue;
    kept.push({ ...withIds[i]!.thread, score: info.score });
  }
  return kept;
}
