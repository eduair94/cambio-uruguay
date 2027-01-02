// The OMEN 15's half of the video pages (docs/app/VIDEO_PAGINAS.md): every hour it asks the site which videos still
// lack their words, reads them from here (YouTube answers a home address and not the server's) and posts them back. It
// also runs a few TikTok searches to discover Uruguayan accounts (docs/app/TIKTOK_URUGUAY.md).
//
//   node --import tsx src/texts.ts [--dry-run]
//
// Env: TIKTOK_INGEST_TOKEN or TIKTOK_INGEST_TOKEN_FILE (default ~/.secrets/tiktok-ingest.token), SITE_URL (default
// https://cambio-uruguay.com), TIKTOK_API_KEY_FILE (default ~/.secrets/tiktok-api.key; without it no account is searched).
import { readFile, stat, writeFile } from "node:fs/promises";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { readVideoDetail } from "../../classes/tiktok/detail";
import { fetchTranscript } from "../../classes/tiktok/transcript";
import { queriesForHour } from "../../classes/tiktokuy/queries";
import { markedText, readYoutubeCaptions } from "../../classes/videopages/captions";
import { ingestToken } from "./token";

const SITE = process.env.SITE_URL || "https://cambio-uruguay.com";
const API = "https://tiktok-api.checkleaked.cc/v1/search";
const API_KEY_FILE = process.env.TIKTOK_API_KEY_FILE || join(homedir(), ".secrets", "tiktok-api.key");
/** YouTube cuts a home address off after a few dozen tracks in a row, for hours: one every ten seconds. */
const YOUTUBE_PAUSE_MS = 10_000;
/** After a cut nobody knocks for a while: measured 2027-01-01, an hour later it still answered 429. */
const YOUTUBE_HOLD_MS = 4 * 3_600_000;
const YOUTUBE_CUT_FILE = join(tmpdir(), "video-texts-youtube-cut");
const TIKTOK_PAUSE_MS = 1_500;
const SEARCHES_PER_RUN = 4;

interface TextRow {
  platform: "youtube" | "tiktok";
  videoId: string;
  status: "ok" | "none" | "failed";
  language: string;
  text: string;
  durationSec: number | null;
}

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));
const log = (line: string): void => console.log(`[video-texts] ${line}`);

async function call<T>(path: string, secret: string, body?: object): Promise<T> {
  const response = await fetch(`${SITE}/api/video-texts/${path}`, {
    method: body ? "POST" : "GET",
    headers: { "content-type": "application/json", "x-ingest-token": secret, "user-agent": "cambio-uruguay-tiktok-collector/1" },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return (await response.json()) as T;
}

/** Each text is posted on its own: a run that is cut short loses nothing it already read. */
async function youtube(ids: readonly string[], post: (row: TextRow) => Promise<void>): Promise<void> {
  const cutAt = await stat(YOUTUBE_CUT_FILE).then(file => file.mtimeMs, () => 0);
  if (ids.length && Date.now() - cutAt < YOUTUBE_HOLD_MS) return log("YouTube cortó hace menos de 4 h: no se le pide nada");
  for (const [index, videoId] of ids.entries()) {
    if (index) await sleep(YOUTUBE_PAUSE_MS);
    const read = await readYoutubeCaptions(videoId);
    if (read.status === "blocked") {
      await writeFile(YOUTUBE_CUT_FILE, videoId);
      return log(`YouTube cortó en el ${index + 1} de ${ids.length}: se vuelve a pedir en 4 h`);
    }
    await post({ platform: "youtube", videoId, status: read.status, language: read.language, text: markedText(read.cues, 20), durationSec: read.durationSec });
  }
}

async function tiktok(urls: readonly { id: string; url: string }[], post: (row: TextRow) => Promise<void>): Promise<void> {
  for (const { id, url } of urls) {
    const detail = await readVideoDetail(url);
    const track = detail?.subtitles[0];
    const cues = track ? await fetchTranscript(track) : null;
    await post({
      platform: "tiktok",
      videoId: id,
      status: cues?.length ? "ok" : detail && !track ? "none" : "failed",
      language: track?.language ?? "",
      text: markedText(cues ?? [], 8),
      durationSec: detail?.durationSec ?? null,
    });
    await sleep(TIKTOK_PAUSE_MS);
  }
}

async function searchAccounts(): Promise<{ handle: string; found: string }[]> {
  const apiKey = (await readFile(API_KEY_FILE, "utf8").catch(() => "")).trim();
  if (!apiKey) return [];
  const accounts = new Map<string, string>();
  for (const query of queriesForHour(Math.floor(Date.now() / 3_600_000), SEARCHES_PER_RUN)) {
    try {
      const response = await fetch(`${API}?count=30&q=${encodeURIComponent(query)}`, { headers: { "x-api-key": apiKey }, signal: AbortSignal.timeout(45_000) });
      if (!response.ok) {
        log(`búsqueda «${query}»: HTTP ${response.status}`);
        continue;
      }
      const { items } = (await response.json()) as { items?: { author?: { uniqueId?: string } }[] };
      for (const item of items ?? []) if (item.author?.uniqueId) accounts.set(item.author.uniqueId.toLowerCase(), query);
    } catch (error) {
      log(`búsqueda «${query}»: ${(error as Error).name}`);
    }
  }
  return [...accounts].map(([handle, found]) => ({ handle, found }));
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const secret = await ingestToken();
  const pending = await call<{ youtube: string[]; tiktok: { id: string; url: string }[] }>("pending", secret);
  const counts = { ok: 0, none: 0, failed: 0 };
  const post = async (row: TextRow): Promise<void> => {
    counts[row.status]++;
    if (dryRun) log(`${row.platform} ${row.videoId} ${row.status} ${row.text.length}`);
    else await call("ingest", secret, { texts: [row] });
  };
  // Different sites: one does not wait for the other.
  const [, , accounts] = await Promise.all([youtube(pending.youtube, post), tiktok(pending.tiktok, post), searchAccounts()]);
  const added = accounts.length && !dryRun ? (await call<{ accounts: number }>("ingest", secret, { accounts })).accounts : 0;
  log(`pedidos ${pending.youtube.length} de YouTube y ${pending.tiktok.length} de TikTok: ${JSON.stringify(counts)} · cuentas ${accounts.length}, nuevas ${added}`);
}

main().catch(error => {
  console.error(`[video-texts] falló: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
