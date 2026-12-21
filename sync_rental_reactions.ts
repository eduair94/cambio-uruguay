// Los canales que COMENTAN alquileres en TikTok (classes/rentalreactions/channels.ts): mira sus
// videos nuevos del segmento, lee qué avisos muestran y busca cada uno en /alquileres-uruguay. Si el
// directorio lo tiene —y Claude confirma comparando cuadros del video con las fotos del aviso—, la
// ficha muestra el video (`/api/rentals/videos/<key>`) y el hub lista el canal y sus videos
// (`/api/rentals/videos`). Escribe sólo APP DB `rentalreactionvideos`. Ver docs/app/RENTAL_REACTIONS.md.
//
// Claude con los créditos de API (classes/anthropic.ts), sin respaldo de Gemini: un video cuesta
// ~US$ 0,06 (medido sobre 9; la confirmación con Sonnet es lo caro) y el tope del mes
// (`RENTAL_REACTIONS_MONTHLY_USD`, 3 por defecto) se suma de la propia colección. Sin crédito, la
// corrida no hace nada.
//
//   --dry-run   lista los videos que tocan; no baja nada ni llama al modelo.
//   --probe=N   procesa N videos de punta a punta e imprime el resultado; no escribe nada.
//   --channel=<id>  sólo ese canal de channels.ts (para probar uno nuevo).
import "./sentry_job";
import "dotenv/config";
import { join } from "node:path";
import { anthropicConfigured, askClaudeWithImages } from "./classes/anthropic";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { REACTION_CHANNELS } from "./classes/rentalreactions/channels";
import { readChannel } from "./classes/rentalreactions/embed";
import type { CandidateRow } from "./classes/rentalreactions/match";
import { runReactions, type ReactionDeps } from "./classes/rentalreactions/run";
import {
  COMPARE_JSON_SCHEMA,
  COMPARE_SYSTEM,
  comparePrompt,
  CONFIRM_JSON_SCHEMA,
  CONFIRM_SYSTEM,
  confirmPrompt,
  confirmed,
  READ_JSON_SCHEMA,
  READ_SYSTEM,
  readPrompt,
  type CompareVerdict,
  type ConfirmAnswer,
} from "./classes/rentalreactions/schema";
import { isDue, loadStates, monthSpendUsd, saveFailure, saveVideo } from "./classes/rentalreactions/store";
import { DEFAULT_LAYOUT, downloadVideo, extractFrame, extractSheets, ffmpegAvailable, videoDuration, withTempDir } from "./classes/rentalreactions/video";
import { preparePhotos } from "./classes/vision/photos";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

const flag = (name: string): string | null => {
  const hit = process.argv.find(arg => arg === `--${name}` || arg.startsWith(`--${name}=`));
  return hit ? (hit.split("=")[1] ?? "") : null;
};

const CANDIDATE_PROJECTION = {
  _id: 0,
  key: 1,
  neighborhood: 1,
  address: 1,
  title: 1,
  description: 1,
  firstSeen: 1,
  lastSeen: 1,
  "offers.listingId": 1,
  "offers.commonExpenses": 1,
  "offers.image": 1,
  "offers.title": 1,
  "offers.details.images": 1,
};

async function main(): Promise<void> {
  if (process.env.RENTAL_REACTIONS_ENABLED === "0") {
    console.log("[rental-reactions] apagado (RENTAL_REACTIONS_ENABLED=0)");
    return;
  }
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const dryRun = flag("dry-run") !== null;
  const probeArg = flag("probe");
  const probe = probeArg === null ? 0 : Math.max(1, Number(probeArg) || 1);
  if (!dryRun && !anthropicConfigured()) {
    console.log("[rental-reactions] sin clave de Claude utilizable: la corrida no hace nada");
    return;
  }
  if (!dryRun && !(await ffmpegAvailable())) throw new Error("ffmpeg no está disponible (FFMPEG_PATH)");
  await appConnection().asPromise();
  const db = appConnection();
  const now = new Date();
  const only = flag("channel")?.trim();
  const channels = only ? REACTION_CHANNELS.filter(channel => channel.id === only) : REACTION_CHANNELS;
  if (only && !channels.length) throw new Error(`no hay canal "${only}" en channels.ts`);

  if (dryRun) {
    for (const channel of channels) {
      const read = await readChannel(channel.tiktok);
      const segment = read.videos.filter(video => channel.captionMatch.test(video.caption));
      const states = await loadStates(segment.map(video => `tiktok:${video.id}`));
      console.log(`[rental-reactions] ${channel.id}: ${read.videos.length} videos, ${segment.length} del segmento${read.failure ? ` (${read.failure})` : ""}`);
      for (const video of segment) {
        const due = isDue(states.get(`tiktok:${video.id}`), now);
        console.log(`  ${due ? "toca " : "listo"} ${new Date(video.createTime * 1000).toISOString().slice(0, 10)} ${video.url} ${video.playAddr ? "" : "(sin archivo)"}`);
      }
    }
    return;
  }

  const monthlyUsd = number("RENTAL_REACTIONS_MONTHLY_USD", 3);
  const spentUsd = probe ? 0 : await monthSpendUsd(now);
  const results: unknown[] = [];
  // Confirmación: el Sonnet más nuevo (elegido con Sonnet 5.5, medido 2026-12-01 contra Opus 5.5 sobre los mismos tres pares: los dos
  // dieron lo mismo; Sonnet cuesta la mitad).
  const confirmModel = (process.env.RENTAL_REACTIONS_CONFIRM_MODEL || "sonnet").trim();
  let lastCandidate = "";

  const deps: ReactionDeps = {
    readChannel: handle => readChannel(handle),
    loadStates: ids => loadStates(ids),
    withVideo: (video, work) =>
      withTempDir(async dir => {
        if (!video.playAddr) return { failure: "el embed no trae el archivo del video" };
        const file = join(dir, "video.mp4");
        if (!(await downloadVideo(video.playAddr, file))) return { failure: "no se pudo bajar el video" };
        const durationSec = await videoDuration(file);
        if (!durationSec) return { failure: "ffprobe no leyó la duración" };
        // Un video de más de 15 minutos no es el segmento (y costaría 75 hojas).
        if (durationSec > 900) return { failure: `video de ${Math.round(durationSec)} s: demasiado largo` };
        const sheets = await extractSheets(file, dir, DEFAULT_LAYOUT);
        if (!sheets.length) return { failure: "ffmpeg no sacó cuadros" };
        return work({ durationSec, sheets, frame: second => extractFrame(file, dir, second) });
      }),
    read: async (open, layout) => {
      const reply = await askClaudeWithImages(
        readPrompt(layout, open.sheets.length, open.durationSec),
        open.sheets.map(data => ({ data, mimeType: "image/jpeg" })),
        { system: READ_SYSTEM, cacheSystem: true, schema: READ_JSON_SCHEMA, maxTokens: 8_000, timeoutMs: 240_000 },
      );
      return reply && reply.value !== undefined ? { raw: reply.value, model: reply.model, costUsd: reply.costUsd } : null;
    },
    findRows: async query =>
      (await db.collection("rentallistings").find(query, { projection: CANDIDATE_PROJECTION }).limit(800).toArray()) as unknown as CandidateRow[],
    photosOf: async candidate => {
      const { photos } = await preparePhotos(candidate.photos, { max: 4, maxAttempts: 8 });
      lastCandidate = candidate.key;
      return photos.map(photo => ({ data: photo.data, mimeType: photo.mimeType }));
    },
    screen: async (frames, photos) => {
      const reply = await askClaudeWithImages(
        comparePrompt(frames.length, photos.length),
        [...frames.map(data => ({ data, mimeType: "image/jpeg" })), ...photos],
        { system: COMPARE_SYSTEM, cacheSystem: true, schema: COMPARE_JSON_SCHEMA, maxTokens: 600, timeoutMs: 90_000 },
      );
      const value = reply?.value as { verdict?: CompareVerdict; reason?: string } | undefined;
      if (!reply || !value?.verdict) return null;
      if (probe) results.push({ screen: lastCandidate, verdict: value.verdict, reason: value.reason });
      return { verdict: value.verdict, reason: String(value.reason ?? ""), costUsd: reply.costUsd };
    },
    confirm: async (frames, photos) => {
      const reply = await askClaudeWithImages(
        confirmPrompt(frames.length, photos.length),
        [...frames.map(data => ({ data, mimeType: "image/jpeg" })), ...photos],
        { system: CONFIRM_SYSTEM, cacheSystem: true, schema: CONFIRM_JSON_SCHEMA, maxTokens: 2_000, timeoutMs: 120_000, model: confirmModel, effort: "medium" },
      );
      if (!reply || reply.value === undefined) return null;
      const answer = reply.value as ConfirmAnswer;
      const ok = confirmed(answer, frames.length, photos.length);
      const reason = (Array.isArray(answer.details) ? answer.details : []).map(item => String(item?.what ?? "")).filter(Boolean).join("; ");
      if (probe) results.push({ confirm: lastCandidate, model: reply.model, ok, verdict: answer.verdict, reason, conflicts: answer.conflicts });
      return { ok, reason, costUsd: reply.costUsd };
    },
    saveVideo: async doc => {
      if (probe) return void results.push(doc);
      await saveVideo(doc, now);
    },
    saveFailure: async (id, video, channel, failure, costUsd, previous) => {
      if (probe) return void results.push({ id, failure, costUsd });
      await saveFailure(
        id,
        { videoId: video.id, url: video.url, channelId: channel.id, publishedAt: new Date(video.createTime * 1000).toISOString() },
        failure,
        costUsd,
        now,
        previous,
      );
    },
    log: line => console.log(line),
  };

  const summary = await runReactions(
    {
      channels,
      now,
      layout: DEFAULT_LAYOUT,
      maxVideos: probe || number("RENTAL_REACTIONS_MAX_VIDEOS", 4),
      budgetUsd: probe ? Number.POSITIVE_INFINITY : monthlyUsd - spentUsd,
      perVideoUsd: 0.3,
    },
    deps,
  );
  if (probe) console.log(JSON.stringify(results, null, 1));
  console.log(`[rental-reactions] ${JSON.stringify({ ...summary, monthUsd: Math.round((spentUsd + summary.costUsd) * 1e4) / 1e4, monthlyUsd })}`);
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[rental-reactions] fallo", error instanceof Error ? error.message : error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
