import { createWriteStream, promises as fs } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { aggregateClaims, type ClaimsAggregate } from "./aggregate";
import { openFirstZipEntry } from "./zip";
import { BOT_USER_AGENT } from "../power/run";
import { isTransientFailure, lastGoodIsRecent, TransientSourceError, withRetries } from "../../resilience";

/**
 * The catalog's slug for the SUR dataset. Around 2026-11 catalogodatos.gub.uy prefixed the
 * Intendencia's datasets with its organization and truncated the long ones, and the old slug answers
 * 404: the claims layer froze while the job failed silently every day (Sentry CAMBIO-URUGUAY-BACKEND-1R).
 * So the slug is tried, then the previous one, then the dataset is looked up by its exact title.
 */
export const SUR_DATASET = "intendencia-montevideo-reclamos-registrados-en-el-sistema-unico-de-reclamos-de-la-intendencia-d";
const SUR_DATASET_PREVIOUS = "reclamos-registrados-en-el-sistema-unico-de-reclamos-de-la-intendencia-de-montevideo";
const SUR_TITLE = "Reclamos registrados en el Sistema Unico de Reclamos de la Intendencia de Montevideo";
export const SUR_DATASET_URL = `https://catalogodatos.gub.uy/dataset/${SUR_DATASET}`;
const CKAN = "https://catalogodatos.gub.uy/api/3/action";

type CkanPackage = { name?: string; title?: string; resources?: Array<Record<string, unknown>> };

const CKAN_PAUSES_MS = [5_000, 20_000, 60_000];

async function ckan(path: string, pausesMs: readonly number[]): Promise<{ ok: boolean; status: number; result?: unknown }> {
  return withRetries(async () => {
    const response = await fetch(`${CKAN}/${path}`, { headers: { "user-agent": BOT_USER_AGENT }, signal: AbortSignal.timeout(20_000) });
    if (response.status >= 500) throw new TransientSourceError(`CKAN HTTP ${response.status}`);
    if (!response.ok) return { ok: false, status: response.status };
    const body = await response.json() as { success?: boolean; result?: unknown };
    return { ok: body.success === true, status: response.status, result: body.result };
  }, { pausesMs, retryable: isTransientFailure });
}

/** The SUR package: by slug, by the previous slug, else the one search hit with the exact title. */
async function surPackage(pausesMs: readonly number[]): Promise<CkanPackage> {
  for (const slug of [SUR_DATASET, SUR_DATASET_PREVIOUS]) {
    const shown = await ckan(`package_show?id=${slug}`, pausesMs);
    if (shown.ok && shown.result) return shown.result as CkanPackage;
    if (shown.status !== 404) throw new Error(`CKAN HTTP ${shown.status}`);
  }
  const searched = await ckan(`package_search?rows=20&q=${encodeURIComponent(`title:"${SUR_TITLE}"`)}`, pausesMs);
  const hits = ((searched.result as { results?: CkanPackage[] } | undefined)?.results || [])
    .filter(item => (item.title || "").trim() === SUR_TITLE);
  if (hits.length !== 1) throw new Error("SUR dataset not found in CKAN");
  return hits[0]!;
}
/** One monthly edition of the archive plus two weeks for its late publication. */
const CLAIMS_LAST_GOOD_MS = 45 * 86_400_000;

/**
 * Whether a failed read left nothing stale: the catalogue did not answer today and the stored edition
 * is still the current one. A renamed or missing dataset, or an edition older than that, is not: it is
 * how the layer froze unnoticed in 2026-11 (CAMBIO-URUGUAY-BACKEND-1R).
 */
export function keptClaimsAreCurrent(error: unknown, kept: ClaimsSnapshot | null, now: Date): boolean {
  return isTransientFailure(error) && lastGoodIsRecent(kept?.source?.fetchedAt, CLAIMS_LAST_GOOD_MS, now);
}

const MAX_ZIP_BYTES = 200 * 1024 * 1024;

export interface ClaimsSnapshot extends ClaimsAggregate {
  source: { url: string; resourceUrl: string; resourceModified: string; fetchedAt: string };
}

/** The SUR archive in CKAN: its download URL and the catalog's modification date. */
export async function surResource(pausesMs: readonly number[] = CKAN_PAUSES_MS): Promise<{ url: string; modified: string }> {
  const found = (await surPackage(pausesMs)).resources?.find(item => /reclamos\.zip$/i.test(String(item.url || "")));
  const url = String(found?.url || ""), modified = String(found?.last_modified || found?.metadata_modified || "");
  if (!/^https:\/\/[a-z0-9.-]+\.gub\.uy\//.test(url) || !Number.isFinite(Date.parse(modified))) throw new Error("SUR resource not found in CKAN");
  return { url, modified };
}

/**
 * Reuses the previous aggregate while CKAN reports the same modification of the SUR archive; when it
 * changed, downloads the ZIP to a temporary file, streams its CSV once and deletes the file.
 */
export async function loadClaims({ previous, locate, force = false, now = new Date() }: {
  previous: ClaimsSnapshot | null;
  locate: (lng: number, lat: number) => string | null;
  force?: boolean;
  now?: Date;
}): Promise<ClaimsSnapshot> {
  const { url, modified } = await surResource();
  if (!force && previous?.source?.resourceModified === modified) return previous;
  const path = join(tmpdir(), `sur-reclamos-${process.pid}-${Date.now()}.zip`);
  try {
    const response = await fetch(url, { headers: { "user-agent": BOT_USER_AGENT }, signal: AbortSignal.timeout(240_000) });
    if (response.status >= 500) throw new TransientSourceError(`SUR download HTTP ${response.status}`);
    if (!response.ok || !response.body) throw new Error(`SUR download HTTP ${response.status}`);
    const declared = Number(response.headers.get("content-length"));
    if (Number.isFinite(declared) && declared > MAX_ZIP_BYTES) throw new Error("SUR archive larger than allowed");
    let bytes = 0;
    const body = Readable.fromWeb(response.body as any);
    body.on("data", (chunk: Buffer) => { bytes += chunk.length; if (bytes > MAX_ZIP_BYTES) body.destroy(new Error("SUR archive larger than allowed")); });
    await pipeline(body, createWriteStream(path));
    const entry = await openFirstZipEntry(path);
    if (!/\.csv$/i.test(entry.name)) throw new Error("SUR archive does not contain a CSV");
    const lines = createInterface({ input: entry.stream, crlfDelay: Infinity });
    const aggregate = await aggregateClaims(lines, locate, now);
    return { ...aggregate, source: { url: SUR_DATASET_URL, resourceUrl: url, resourceModified: modified, fetchedAt: now.toISOString() } };
  } finally {
    await fs.rm(path, { force: true });
  }
}
