// The OMEN 15's half of the TikTok demand queue (docs/app/TIKTOK_DEMAND.md): read the curated
// accounts and post every video to the app. Run by the box's scheduled task through
// scripts/tiktok-demand/omen-run.ps1, which pulls main first.
//
//   node --import tsx src/collect.ts [--dry-run]
//
// Env: TIKTOK_INGEST_TOKEN or TIKTOK_INGEST_TOKEN_FILE (default ~/.secrets/tiktok-ingest.token),
// TIKTOK_INGEST_URL (default https://cambio-uruguay.com/api/tiktok-demand/ingest),
// TIKTOK_COLLECTOR_STATE (default ~/.tiktok-demand/state.json), OPENAI_ENV_FILE (default
// ~/.secrets/openai.env: a dotenv with OPENAI_API_KEY, read only by this process, never a
// machine-wide variable) for the Whisper fallback, FFMPEG_PATH (omen-run.ps1 puts the box's on PATH).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir, hostname } from "node:os";
import { dirname, join } from "node:path";
import { readChannel } from "../../classes/tiktok/creator";
import { readVideoDetail } from "../../classes/tiktok/detail";
import { fetchTranscript } from "../../classes/tiktok/transcript";
import { TIKTOK_CHANNELS } from "../../classes/videos/tiktokChannels";
import { collect, type CollectedVideo, type CollectorState } from "./collector";
import { transcribeAudio } from "./speech";

const INGEST_URL = process.env.TIKTOK_INGEST_URL || "https://cambio-uruguay.com/api/tiktok-demand/ingest";
const STATE_FILE = process.env.TIKTOK_COLLECTOR_STATE || join(homedir(), ".tiktok-demand", "state.json");
const TOKEN_FILE = process.env.TIKTOK_INGEST_TOKEN_FILE || join(homedir(), ".secrets", "tiktok-ingest.token");
/** Below the route's 100 per post, and small enough that one bad batch loses little. */
const BATCH = 40;
/**
 * Whisper calls per run. A normal day brings a handful of new videos without TikTok's track; the cap
 * only matters when the state is lost and every video looks new (US$ 0.006 a minute, ≤ 30 min each).
 */
const MAX_WHISPER = 40;
process.env.OPENAI_ENV_FILE ||= join(homedir(), ".secrets", "openai.env");

async function readState(): Promise<CollectorState> {
  try {
    const parsed = JSON.parse(await readFile(STATE_FILE, "utf8")) as CollectorState;
    return { seen: parsed && typeof parsed.seen === "object" ? parsed.seen : {} };
  } catch {
    return { seen: {} };
  }
}

async function token(): Promise<string> {
  const value = (process.env.TIKTOK_INGEST_TOKEN || (await readFile(TOKEN_FILE, "utf8").catch(() => ""))).trim();
  if (!/^[a-f0-9]{64}$/.test(value)) throw new Error(`sin token de ingesta (TIKTOK_INGEST_TOKEN o ${TOKEN_FILE})`);
  return value;
}

async function post(body: object, secret: string): Promise<void> {
  const response = await fetch(INGEST_URL, {
    method: "POST",
    headers: { "content-type": "application/json", "x-ingest-token": secret, "user-agent": "cambio-uruguay-tiktok-collector/1" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(60_000),
  });
  if (!response.ok) throw new Error(`la ingesta contestó HTTP ${response.status}`);
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const secret = dryRun ? "" : await token();
  const started = Date.now();
  let whisperCalls = 0;
  let whisperHeard = 0;
  const notes = new Map<string, number>();
  const result = await collect(
    TIKTOK_CHANNELS.map(c => c.handle),
    await readState(),
    {
      readChannel: handle => readChannel(handle),
      readDetail: url => readVideoDetail(url),
      fetchTranscript: track => fetchTranscript(track),
      speechToText: async detail => {
        if (dryRun || whisperCalls >= MAX_WHISPER) return null;
        whisperCalls += 1;
        const speech = await transcribeAudio(detail);
        if ("cues" in speech) {
          whisperHeard += 1;
          return speech.cues;
        }
        notes.set(speech.note, (notes.get(speech.note) ?? 0) + 1);
        return null;
      },
      sleep: ms => new Promise(resolve => setTimeout(resolve, ms)),
      now: () => new Date(),
    },
  );
  const fresh = result.videos.filter(v => "transcript" in v);
  const withText = fresh.filter(v => v.transcript).length;
  const failed = result.channels.filter(c => c.failure);
  console.log(
    `[tiktok-collect] ${result.channels.length} cuentas (${failed.length} sin leer), ${result.videos.length} videos, ` +
      `${fresh.length} nuevos (${withText} con transcripción) en ${Math.round((Date.now() - started) / 1000)} s`,
  );
  for (const c of failed) console.log(`[tiktok-collect]   @${c.handle}: ${c.failure}`);
  if (whisperCalls) console.log(`[tiktok-collect] Whisper: ${whisperHeard} de ${whisperCalls} sin pista de TikTok transcriptos`);
  for (const [note, count] of notes) console.log(`[tiktok-collect]   ${count} × ${note}`);
  if (dryRun) {
    for (const v of fresh.slice(0, 5)) console.log(`  @${v.handle} ${v.id} ${v.plays ?? "?"} rep. ${v.transcriptStatus}: ${v.caption.slice(0, 80)}`);
    console.log("[tiktok-collect] DRY RUN: no se envió nada");
    return;
  }

  // Every batch but the last carries only videos; the last one closes the run with the account list.
  const batches: CollectedVideo[][] = [];
  for (let i = 0; i < result.videos.length; i += BATCH) batches.push(result.videos.slice(i, i + BATCH));
  if (!batches.length) batches.push([]);
  for (const [i, videos] of batches.entries()) {
    const last = i === batches.length - 1;
    await post({ host: hostname().slice(0, 60), videos, channels: last ? result.channels : [] }, secret);
  }
  // Only after the app has everything: a lost post means those videos are read again next run.
  await mkdir(dirname(STATE_FILE), { recursive: true });
  await writeFile(STATE_FILE, JSON.stringify(result.state));
  console.log(`[tiktok-collect] enviado en ${batches.length} tanda(s)`);
}

main().catch(error => {
  console.error(`[tiktok-collect] falló: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
