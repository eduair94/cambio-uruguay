// The shared grounded Gemini client for the whole backend: bank news, lender TEAs, price
// predictions, move explanations, UY figures, cost-of-living, debt relief — and the customs norms
// gate (via classes/aduana/gemini.ts, which re-exports from here).
//
// classes/ai_service.ts's `classify()` is a plain chat completion: no web access, no grounding. A
// model asked over a plain completion "does the decree still say USD 800?" can only answer from
// memory, and it will happily say yes — which is exactly how every date on a page ends up stamped
// "verified" by nobody. This module is the opposite contract: Gemini with the Google Search tool
// ON, returning the text AND the URIs of the pages it actually retrieved, so callers can refuse
// any proposal whose citation the model never opened (a cited URL it did not fetch is a
// hallucinated citation, which is the whole failure this module exists to stop).
//
// Same endpoint + guardrail + graceful-null pattern as app/server/utils/costOfLivingLive.ts, which
// does this app-side. Ported into the root backend because the scheduled jobs run here, and here
// the env comes from dotenv, not useRuntimeConfig.
//
// It NEVER throws. No key, HTTP error, timeout, empty candidate — all of it is `null`, which every
// caller reads as "no update this cycle".
import axios from "axios";
import "dotenv/config";
import fs from "fs";
import path from "path";
import { monthSpend, recordSpend } from "./aiSpend";

// Model is env-overridable so a billing upgrade can swap in a bigger model with no code change.
// The default MUST be a model that is still served AND still supports the google_search grounding
// tool: `gemini-2.5-flash` was retired mid-2026 ("no longer available to new users" → a hard 404 on
// generateContent) and, because this shared client is the single Gemini path for every scheduled
// job, that one dead id silently took the WHOLE fleet down (banks-news / uy-figures / cost-of-living
// / debt-relief / aduana / loan Gemini-lenders / predictions / explain all stopped writing; only
// loan-rates' regex fallback kept producing). `gemini-2.5-flash-lite` is the current grounding-
// capable model verified working on the free-tier key.
export const GEMINI_MODEL = (process.env.GEMINI_MODEL || "gemini-2.5-flash-lite").trim();
const MODELS_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const TIMEOUT_MS = 30000;
/** Transient statuses worth retrying: 429 = free-tier per-minute quota, 503 = model overloaded. */
const RETRY_STATUSES = new Set([429, 503]);
const MAX_RETRIES = 4;
/**
 * Base for the exponential backoff, in ms. Env-overridable purely so the test suite can run the
 * retry path in milliseconds instead of the ~22 s a real four-attempt backoff takes.
 */
const RETRY_BASE_MS = ((): number => {
  const raw = Number(process.env.GEMINI_RETRY_BASE_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : 1500;
})();

// Free-tier keys cap *grounded* generateContent at a low requests-per-minute rate. A caller firing
// at concurrency 4 (banks-news) blows past that in the first second and every call after the first
// draws a 429 — backoff alone can't recover because the whole burst keeps re-arriving. Setting
// GEMINI_MIN_INTERVAL_MS>0 paces the START of successive Gemini requests through one shared slot
// clock, serialising spacing across all concurrent callers regardless of their own concurrency
// (e.g. 15000 keeps a free-tier key under its grounded RPM). Default is 0 (no pacing): this project
// runs on a billed key whose RPM is high enough for concurrency 4, and 0 keeps the mocked test
// suite instant.
const MIN_INTERVAL_MS = ((): number => {
  const raw = Number(process.env.GEMINI_MIN_INTERVAL_MS);
  return Number.isFinite(raw) && raw > 0 ? raw : 0;
})();
let nextSlot = 0;
async function pace(): Promise<void> {
  if (MIN_INTERVAL_MS <= 0) return;
  const now = Date.now();
  const wait = Math.max(0, nextSlot - now);
  nextSlot = Math.max(now, nextSlot) + MIN_INTERVAL_MS;
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
}

/**
 * POST to Gemini with backoff on transient rate-limit / overload responses. The free-tier key has a
 * low requests-per-minute cap, so a burst (banks-news fires 11 grounded calls/lang at concurrency 4)
 * routinely draws 429s that a single-shot request would drop as `null` — losing that entity's news
 * for the day. Honour `Retry-After` when Google sends it, else exponential backoff with jitter so
 * the concurrent workers don't retry in lockstep. Any non-transient error (404 dead model, 400 bad
 * request) throws immediately — the caller's try/catch still turns it into the module's `null`.
 */
async function postGemini<T = GeminiResponse>(
  body: unknown,
  timeoutMs: number,
  apiKey: string,
  endpoint: string
): Promise<{ data: T }> {
  let lastErr: any;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      await pace();
      return await axios.post<T>(endpoint, body, {
        timeout: timeoutMs,
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      });
    } catch (err: any) {
      lastErr = err;
      const status = err?.response?.status;
      if (!RETRY_STATUSES.has(status) || attempt === MAX_RETRIES) throw err;
      const retryAfter = Number(err?.response?.headers?.["retry-after"]);
      const waitMs =
        Number.isFinite(retryAfter) && retryAfter > 0
          ? retryAfter * 1000
          : Math.min(30000, RETRY_BASE_MS * 2 ** attempt) + Math.floor(Math.random() * RETRY_BASE_MS);
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }
  throw lastErr;
}
/** Following one grounding redirect must never hold a scheduled job hostage. */
const RESOLVE_TIMEOUT_MS = 8000;
const MAX_CHUNKS = 20;

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
      groundingSupports?: GroundingSupport[];
    };
  }>;
  modelVersion?: string;
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
}

export interface GroundingChunk {
  web?: { uri?: string; title?: string };
}

export interface GroundingSupport {
  segment: { text: string; startIndex?: number; endIndex: number };
  groundingChunkIndices: number[];
}

export interface GroundedHeadline {
  title: string;
  source: string;
  link: string;
}

export interface GroundedReply {
  /** The model's raw text. Still needs fence-stripping + JSON.parse — we never hand-repair it. */
  text: string;
  /**
   * URIs of the pages the model actually retrieved on this call, RESOLVED past Google's redirect
   * wrapper and compacted (no holes). Empty means it never searched, and an empty list admits
   * nothing: see norms.ts#isGrounded. `norms.ts` asks "did the model open this?" — holes would lie.
   */
  sourceUris: string[];
  /**
   * Raw chunks, index-aligned with `resolvedByChunk` and `supports`' groundingChunkIndices. For
   * groundedHeadlines(). Optional (not just empty-array-default) so that a hand-built
   * `GroundedReply` literal that predates this field — e.g. `tests/aduana/norms.test.ts`'s mock
   * helper, which the "do not touch the aduana tests" rule forbids editing — stays a valid
   * `GroundedReply` without a type error. `askGrounded` itself always populates all three.
   */
  chunks?: GroundingChunk[];
  supports?: GroundingSupport[];
  /** Index-aligned with `chunks`: the resolved url, or null when the redirect never resolved. */
  resolvedByChunk?: Array<string | null>;
}

const KEY_FILE_NAME = "gemini_api_key";

/**
 * This project's own key: the gitignored `gemini_api_key` that scripts/deploy-backend.sh writes from
 * the CI secret GEMINI_API_KEY. It wins over the `.env`, whose key other projects spend too. Read on
 * every call, so the running API picks a new key up without a restart.
 *
 * `NUXT_GEMINI_API_KEY` is the older name, still accepted.
 */
function geminiKey(): string {
  try {
    const own = fs.readFileSync(path.join(process.cwd(), KEY_FILE_NAME), "utf8").trim();
    if (own) return own;
  } catch {
    /* not shipped yet */
  }
  return process.env.GEMINI_API_KEY || process.env.NUXT_GEMINI_API_KEY || "";
}

// ── Monthly cap and ledger (classes/aiSpend.ts) ────────────────────────────────────────────────

const SPEND_LABEL = "gemini";
const DEFAULT_MONTHLY_CAP_USD = 10;

/** Dollars per million tokens [input, output with thinking], list prices of 2026-12-23. */
const PRICES: Array<[RegExp, number, number]> = [
  [/^gemini-2\.5-flash-lite/, 0.1, 0.4],
  [/^gemini-3(\.\d)?-flash-lite/, 0.3, 2.5],
  [/^gemini-3(\.\d)?-flash/, 1.5, 7.5],
];
/** Any other model is priced like the most expensive one these jobs could be pointed at. */
const UNKNOWN_PRICE: [number, number] = [3, 15];

/**
 * Estimated dollars of one answer. Web searches are NOT in it: the jobs can make several hundred on a
 * busy day, still under the 1,500 a day Google includes with Gemini 2.5, which is what production
 * runs. Gemini 3 includes only 5,000 a month: count them here before moving GEMINI_MODEL to it.
 */
export function estimateGeminiCostUsd(model: string, used: GeminiResponse["usageMetadata"]): number {
  const known = PRICES.find(([pattern]) => pattern.test(model));
  const [inPrice, outPrice] = known ? [known[1], known[2]] : UNKNOWN_PRICE;
  const output = (Number(used?.candidatesTokenCount) || 0) + (Number(used?.thoughtsTokenCount) || 0);
  return ((Number(used?.promptTokenCount) || 0) * inPrice + output * outPrice) / 1_000_000;
}

let cappedWarned = false;

/**
 * Is this month's money spent? `GEMINI_MONTHLY_CAP_USD` (default 10; 0 = no cap, like the Claude
 * keys). A job that only has Gemini asks this to end quietly: the cap is a decision, not a failure.
 */
export function geminiCapped(): boolean {
  const raw = (process.env.GEMINI_MONTHLY_CAP_USD || "").trim();
  const cap = raw && Number(raw) >= 0 ? Number(raw) : DEFAULT_MONTHLY_CAP_USD;
  if (cap === 0) return false;
  const spent = monthSpend(Date.now()).get(SPEND_LABEL) ?? 0;
  if (spent < cap) return false;
  if (!cappedWarned) console.warn(`[gemini] US$ ${spent.toFixed(2)} estimados este mes, tope US$ ${cap} — se saltea hasta el mes que viene`);
  cappedWarned = true;
  return true;
}

/** The key a text call may spend now, or null: no key, or the month's cap is reached. */
const spendableKey = (): string | null => (geminiCapped() ? null : geminiKey() || null);

/** Test seam. */
export function __resetGeminiForTests(): void {
  cappedWarned = false;
}

/** One generateContent call, its cost noted in the month's ledger. */
async function generate(apiKey: string, body: unknown, timeoutMs: number, pinned?: string): Promise<{ data: GeminiResponse }> {
  const model = (pinned || GEMINI_MODEL).trim();
  const res = await postGemini<GeminiResponse>(body, timeoutMs, apiKey, `${MODELS_BASE}/${model}:generateContent`);
  const served = res.data?.modelVersion || model;
  recordSpend(Date.now(), SPEND_LABEL, served, estimateGeminiCostUsd(served, res.data?.usageMetadata));
  return res;
}

/**
 * Can Gemini answer now? No key or no money left this month → every caller is a no-op, and a missing
 * key says so out loud: this gate was once unconfigured in production from the day it shipped, and
 * nobody could tell from the logs.
 */
export function geminiConfigured(): boolean {
  if (!geminiKey()) {
    console.warn(`[gemini] no ${KEY_FILE_NAME} file, GEMINI_API_KEY or NUXT_GEMINI_API_KEY — Gemini calls are a no-op`);
    return false;
  }
  return !geminiCapped();
}

/**
 * Resolve one grounding chunk's redirect wrapper to the real URL it points at.
 *
 * Google does not hand the source URL back directly: `groundingChunks[].web.uri` is a
 * `vertexaisearch.cloud.google.com/grounding-api-redirect/...` link. The only reliable signal for
 * the real URL is the `Location` header of the FIRST redirect response — NOT axios's
 * post-redirect `responseUrl` with `maxRedirects` > 0: `responseUrl` equals the REQUESTED url
 * whenever no redirect was actually followed, and Google's redirect endpoint answering HEAD with
 * 405 / 404, or a 200 meta-refresh, are all common — none of which throw under
 * `validateStatus: () => true`. So a blocked resolution used to silently "succeed" by resolving
 * to the wrapper URI itself. `maxRedirects: 0` plus reading `Location` directly removes that
 * ambiguity: only a response that actually carries `Location` counts as resolved.
 *
 * When it does not resolve, this returns `null` — never the wrapper URI, and never a
 * `https://<web.title>` fallback (an earlier version fell back to the title; `title` is the
 * source domain only by convention, is not verified, and is not a security boundary — pretending
 * an unresolved chunk "grounds" via its title is exactly the kind of lie this module exists to
 * catch). A comment used to live here claiming a failed resolution "can only make the gate
 * stricter" — that is false at host granularity: if the redirect endpoint stops answering with a
 * clean 3xx (which happens — 405s and meta-refreshes are routine), EVERY chunk fails to resolve,
 * EVERY proposal then fails `isGrounded`, and `pendingReview` — a union nothing discharges except
 * an actual future confirmation — accumulates every fact this module knows about, forever. A
 * permanently flagged fact is not a stricter gate; it is a gate that stopped functioning while
 * still ringing an alarm that looks like it's working.
 */
async function resolveUri(web: { uri?: string }): Promise<string | null> {
  if (!web.uri) return null;
  try {
    const res = await axios.get(web.uri, {
      timeout: RESOLVE_TIMEOUT_MS,
      maxRedirects: 0,
      validateStatus: () => true,
    });
    const loc = res.headers?.location as string | undefined;
    return loc || null; // no Location on the first hop ⇒ unresolved — never the wrapper itself
  } catch {
    return null;
  }
}

/**
 * One grounded question to Gemini. Returns the reply text plus the pages it retrieved, or `null`
 * on anything at all going wrong (including "not configured").
 */
export async function askGrounded(prompt: string): Promise<GroundedReply | null> {
  const apiKey = spendableKey();
  if (!apiKey) return null;

  try {
    const res = await generate(
      apiKey,
      {
        contents: [{ parts: [{ text: prompt }] }],
        tools: [{ google_search: {} }],
      },
      TIMEOUT_MS
    );

    const candidate = res.data?.candidates?.[0];
    const text = (candidate?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) return null;

    const webChunks = (candidate?.groundingMetadata?.groundingChunks ?? [])
      .slice(0, MAX_CHUNKS)
      .map((c) => c.web)
      .filter((w): w is { uri?: string; title?: string } => !!w);

    const settled = await Promise.allSettled(webChunks.map(resolveUri));
    // resolvedByChunk is index-aligned with chunks (a hole = a chunk that never resolved). Aduana's
    // norms.ts only ever asks "is this citation in the list?", so it reads sourceUris (compacted);
    // groundedHeadlines needs the alignment to pair a chunk with its real url, so it reads
    // resolvedByChunk instead.
    const resolvedByChunk = settled.map((s) => (s.status === "fulfilled" ? s.value : null));
    const sourceUris = resolvedByChunk.filter((u): u is string => typeof u === "string" && u.length > 0);

    return {
      text,
      sourceUris,
      chunks: webChunks.map((web) => ({ web })),
      supports: candidate?.groundingMetadata?.groundingSupports ?? [],
      resolvedByChunk,
    };
  } catch (error: any) {
    console.warn("[gemini] grounded call failed:", error?.message || error);
    return null;
  }
}

/**
 * Cited headlines from one grounded reply.
 *
 * Gemini's `groundingChunks[].web.title` is the bare DOMAIN, not a headline — the API has no
 * headline field. So the title is built from `groundingSupports`: the segment of the model's own
 * grounded narrative that cites this chunk most specifically (fewest chunks on that segment;
 * earliest wins ties), falling back to the domain. This is the port of the app's
 * utils/geminiGrounding.ts — with ONE deliberate difference: `link` is the RESOLVED url, and a
 * chunk whose redirect did not resolve is DROPPED. The app publishes the vertexaisearch wrapper as
 * the link, which is not a source and cannot be verified; and loanGeminiRate.ts gates on
 * `web.title` as if it were the host, which is a convention, not a guarantee (see resolveUri).
 */
export function groundedHeadlines(reply: GroundedReply, limit = 3): GroundedHeadline[] {
  const chunks = reply.chunks ?? [];
  const resolvedByChunk = reply.resolvedByChunk ?? [];
  const best = new Map<number, GroundingSupport>();
  for (const support of reply.supports ?? []) {
    for (const idx of support.groundingChunkIndices) {
      const current = best.get(idx);
      if (!current || support.groundingChunkIndices.length < current.groundingChunkIndices.length) {
        best.set(idx, support);
      }
    }
  }

  const out: GroundedHeadline[] = [];
  chunks.forEach((chunk, idx) => {
    const link = resolvedByChunk[idx]; // index-aligned; null/undefined ⇒ this chunk never resolved
    if (!link) return;
    const domain = (chunk.web?.title ?? "").replace(/^www\./i, "");
    const raw = best.get(idx)?.segment.text?.trim();
    const title = truncate(raw || domain, 140);
    if (!title) return;
    out.push({ title, source: domain || hostOf(link), link });
  });
  return out.slice(0, limit);
}

const truncate = (t: string, max: number): string => (t.length > max ? t.slice(0, max - 3) + "..." : t);
const hostOf = (u: string): string => {
  try {
    return new URL(u).hostname.replace(/^www\./i, "");
  } catch {
    return "";
  }
};

/**
 * One NON-grounded question about an IMAGE we already downloaded.
 *
 * Same client, same pacing and retries as {@link askPlain}; the only difference is the extra
 * inline part. Used to read a brand off a product photo when the seller's title says nothing —
 * Marketplace titles in particular are often just "silla de escritorio". Keep the images small:
 * the payload is base64, so a 2 MB photo becomes a ~2.7 MB request.
 */
export async function askWithImage(
  prompt: string,
  image: { data: Buffer; mimeType: string },
  timeoutMs = TIMEOUT_MS
): Promise<string | null> {
  const apiKey = spendableKey();
  if (!apiKey) return null;
  try {
    const res = await generate(
      apiKey,
      {
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: image.mimeType, data: image.data.toString("base64") } },
            ],
          },
        ],
      },
      timeoutMs
    );
    const text = (res.data?.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    return text || null;
  } catch (error: any) {
    console.warn("[gemini] image call failed:", error?.message || error);
    return null;
  }
}

/**
 * Gemini answers 400 to a schema that carries `additionalProperties`, which Claude's structured
 * outputs need (`toClaudeSchema` adds it by itself). A schema written with it worked with Claude and
 * broke only on the fallback, when it was needed (2026-12-21).
 */
export function toGeminiSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(toGeminiSchema);
  if (!schema || typeof schema !== "object") return schema;
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key]) => key !== "additionalProperties")
      .map(([key, value]) => [key, toGeminiSchema(value)])
  );
}

/**
 * One NON-grounded question about SEVERAL images whose answer must be JSON matching `schema`.
 *
 * {@link askWithImage} plus {@link askJSON}: the used-car directory asks it whether an advert's own
 * photos show the car its own text describes. Images travel base64, so the caller keeps them small
 * and few — a handful of thumbnails, never a full gallery at full size.
 *
 * An image may carry a `label` («Foto 0»): it travels as a text part right before that image, the
 * same contract as `askClaudeWithImages`, so an answer that cites photos by number cites the caller's.
 */
export async function askJSONWithImages<T>(
  prompt: string,
  images: ReadonlyArray<{ data: Buffer; mimeType: string; label?: string }>,
  schema: unknown,
  opts: { system?: string; model?: string; temperature?: number; maxOutputTokens?: number; timeoutMs?: number } = {}
): Promise<T | null> {
  const apiKey = spendableKey();
  if (!apiKey || !images.length) return null;
  try {
    const res = await generate(
      apiKey,
      {
        ...(opts.system ? { systemInstruction: { parts: [{ text: opts.system }] } } : {}),
        contents: [
          {
            role: "user",
            parts: [
              { text: prompt },
              ...images.flatMap((image) => [
                ...(image.label ? [{ text: image.label }] : []),
                { inline_data: { mime_type: image.mimeType, data: image.data.toString("base64") } },
              ]),
            ],
          },
        ],
        generationConfig: {
          temperature: opts.temperature ?? 0.1,
          maxOutputTokens: opts.maxOutputTokens ?? 2048,
          responseMimeType: "application/json",
          responseSchema: toGeminiSchema(schema),
        },
      },
      opts.timeoutMs ?? 90000,
      opts.model
    );
    const text = (res.data?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch (error: any) {
    console.warn("[gemini] json+images call failed:", error?.message || error);
    return null;
  }
}

/**
 * Keys the embedding endpoint may use, in order of preference.
 *
 * More than one is not redundancy, it is CAPACITY. The embedding quota is
 * `EmbedContentRequestsPerDayPerUserPerProjectPerModel-FreeTier` = 1 000/day — metered per PROJECT,
 * and every item inside a batch counts as one request. The site's corpus needs several thousand, so
 * a single key cannot finish a first index build in a day no matter how it is paced. Two keys from
 * two projects is two allowances, and the build finishes in half the days.
 *
 * `GEMINI_EMBED_KEYS` (comma-separated) is the explicit form. Without it, whatever distinct keys the
 * environment already has are used — this box has a different key in the backend `.env` than the
 * app was configured with, which is free capacity nobody was spending.
 *
 * Order matters only for the first call: once a key answers 429 after backoff, it is retired for
 * the rest of the process and the next one takes over.
 */
function embedKeys(): string[] {
  const explicit = (process.env.GEMINI_EMBED_KEYS || "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  if (explicit.length) return [...new Set(explicit)];
  return [
    ...new Set(
      [process.env.GEMINI_EMBED_API_KEY, process.env.GEMINI_API_KEY, process.env.NUXT_GEMINI_API_KEY]
        .map((k) => (k || "").trim())
        .filter(Boolean)
    ),
  ];
}

/** Keys that answered 429 after backoff — i.e. out of daily quota. Process-scoped. */
const exhaustedKeys = new Set<string>();

/** Test seam, and for a long-lived process that outlives a UTC day boundary. */
export function __resetEmbedKeysForTests(): void {
  exhaustedKeys.clear();
}

/** How much embedding capacity this process still believes it has, as a key count. */
export function embedKeysAvailable(): number {
  return embedKeys().filter((k) => !exhaustedKeys.has(k)).length;
}

/**
 * Embeddings.
 *
 * Here rather than in classes/rag/embed.ts because `tests/gemini_key_ownership.test.ts` requires it
 * and the requirement is right: one file reads the key, paces the calls and owns the backoff. The
 * embedding endpoint is a different path on the same host with the same quota, so a second client
 * would mean a second unpaced burst competing with the grounded jobs for the same per-minute limit
 * — and, eventually, a second copy of every retry bug fixed once here.
 *
 * `taskType` matters: indexing a page and querying with a Reddit question are asymmetric, and the
 * model embeds them into the same space optimised for that asymmetry. Using one task type for both
 * measurably costs recall.
 *
 * Returns one entry per input, index-aligned, `null` where the API returned nothing usable. Never
 * throws — same contract as the rest of this module.
 */
export async function embedContents(
  texts: readonly string[],
  opts: { model: string; dims: number; taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"; timeoutMs?: number }
): Promise<Array<number[] | null>> {
  const keys = embedKeys();
  if (!keys.length || !texts.length) return texts.map(() => null);

  for (const apiKey of keys) {
    if (exhaustedKeys.has(apiKey)) continue;
    try {
      const res = await postGemini<{ embeddings?: Array<{ values?: number[] }> }>(
        {
          requests: texts.map((text) => ({
            model: `models/${opts.model}`,
            content: { parts: [{ text }] },
            taskType: opts.taskType,
            outputDimensionality: opts.dims,
          })),
        },
        opts.timeoutMs ?? 45000,
        apiKey,
        `${MODELS_BASE}/${opts.model}:batchEmbedContents`
      );

      const out = res.data?.embeddings ?? [];
      return texts.map((_t, i) => {
        const values = out[i]?.values;
        return Array.isArray(values) && values.length === opts.dims ? values : null;
      });
    } catch (error: any) {
      const status = error?.response?.status;
      if (status === 429) {
        // postGemini already backed off and retried; a 429 that survives that is the DAILY cap,
        // not a burst. Retiring the key for this process is the only thing left that helps, and it
        // is what makes a second key worth having.
        exhaustedKeys.add(apiKey);
        console.warn(
          `[gemini] clave …${apiKey.slice(-6)} sin cupo diario de embeddings; ` +
            `${keys.filter((k) => !exhaustedKeys.has(k)).length} clave(s) todavía disponibles`
        );
        continue;
      }
      console.warn(`[gemini] embedding batch of ${texts.length} failed:`, status || error?.message || error);
      return texts.map(() => null);
    }
  }

  return texts.map(() => null);
}

/** One NON-grounded question (no google_search). For synthesis passes over text we already have. */
export async function askPlain(prompt: string, timeoutMs = TIMEOUT_MS): Promise<string | null> {
  const apiKey = spendableKey();
  if (!apiKey) return null;
  try {
    const res = await generate(apiKey, { contents: [{ parts: [{ text: prompt }] }] }, timeoutMs);
    const text = (res.data?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
    return text || null;
  } catch (error: any) {
    console.warn("[gemini] plain call failed:", error?.message || error);
    return null;
  }
}

/**
 * One NON-grounded question whose answer must be JSON matching `schema` (Gemini structured output:
 * responseMimeType + responseSchema). Same key, pacing and retries as the rest of this module.
 * Returns the parsed object, or null on anything at all going wrong — a bad parse is null, never a
 * hand-repaired guess. `model` overrides GEMINI_MODEL for callers that pinned their own (a
 * classification series must not change model under it because the grounded jobs moved on).
 */
export async function askJSON<T>(
  prompt: string,
  schema: unknown,
  opts: { system?: string; model?: string; temperature?: number; maxOutputTokens?: number; timeoutMs?: number } = {}
): Promise<T | null> {
  const apiKey = spendableKey();
  if (!apiKey) return null;
  try {
    const res = await generate(
      apiKey,
      {
        ...(opts.system ? { systemInstruction: { parts: [{ text: opts.system }] } } : {}),
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: opts.temperature ?? 0.1,
          maxOutputTokens: opts.maxOutputTokens ?? 32768,
          responseMimeType: "application/json",
          responseSchema: toGeminiSchema(schema),
        },
      },
      opts.timeoutMs ?? 120000,
      opts.model
    );
    const text = (res.data?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
    if (!text) return null;
    return JSON.parse(text) as T;
  } catch (error: any) {
    console.warn("[gemini] json call failed:", error?.message || error);
    return null;
  }
}
