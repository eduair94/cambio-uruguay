// Lee en las FOTOS de los avisos de computadoras de Facebook lo que su texto no dice: muchos
// vendedores no escriben las piezas y adjuntan una captura de «Acerca de», del Administrador de
// tareas, la etiqueta del equipo o la factura. Medido el 18/12/2026 sobre 27 avisos sin procesador ni
// placa declarados: 16 (59 %) muestran sus especificaciones en una foto.
//
// No publica nada: guarda lo leído en la privada `computerphotospecs` (APP DB) y `currency-computadoras`
// lo mezcla en su próxima corrida, sólo en los campos que el texto dejó vacíos
// (classes/computadoras/photos/evidence.ts decide qué se acepta). Mira las fotos que
// `currency-fb-photos` ya copió al bucket del sitio: no le pide nada a Facebook.
//
// Claude Haiku 5.5 con los créditos de API (classes/anthropic.ts). Cuando ninguna clave de Claude
// puede contestar (tope mensual, sin crédito), lee Gemini con un tope de avisos por corrida
// (classes/computadoras/photos/ask.ts dice por qué acá sí y en `currency-photo-facts` no).
// docs/app/COMPUTADORAS.md, «Especificaciones leídas de las fotos».
//
//   --dry-run   arma la cola y la muestra; no baja fotos ni llama al modelo.
//   --probe=N   mira N avisos de punta a punta e imprime el resultado; no escribe nada.
import "./sentry_job";
import "dotenv/config";
import { anthropicConfigured, askClaudeWithImages } from "./classes/anthropic";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { readListings } from "./classes/computadoras/catalog";
import { createPhotoAsker } from "./classes/computadoras/photos/ask";
import { photoSpecsOf } from "./classes/computadoras/photos/evidence";
import { PHOTOS_PER_LISTING, buildPhotoQueue, photoNeed, type PhotoQueueSubject } from "./classes/computadoras/photos/queue";
import { COMPUTER_PHOTOS_JSON_SCHEMA, COMPUTER_PHOTOS_SYSTEM, COMPUTER_PHOTOS_VERSION, computerPhotoLabel, computerPhotosPrompt, normalizePhotoRead, type NormalizedPhotoRead } from "./classes/computadoras/photos/schema";
import { loadPhotoReads, monthSpendUsd, prunePhotoReads, savePhotoFailure, savePhotoRead, savePhotoRunMeta } from "./classes/computadoras/photos/store";
import { loadFacebookDetails, loadRawListings } from "./classes/computadoras/store";
import { COMPUTER_FRESH_DAYS } from "./classes/computadoras/types";
import { loadItemPhotos } from "./classes/fbphotos/store";
import { GEMINI_MODEL, askJSONWithImages, geminiConfigured } from "./classes/gemini";
import { PUBLIC_PHOTOS_BASE } from "./classes/media/b2";
import { fetchBuffer } from "./classes/rentals/net";
import { preparePhotos, type PreparedPhoto } from "./classes/vision/photos";
import { runVisionQueue, type ModelAnswer } from "./classes/vision/run";

const TAG = "[computadoras-fotos]";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

const flag = (name: string): string | null => {
  const hit = process.argv.find((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
  return hit ? (hit.split("=")[1] ?? "") : null;
};

const dayOf = (date: Date): string => date.toISOString().slice(0, 10);

/** Del bucket del propio sitio (Cloudflare delante): sin el espaciado por host de las fuentes ajenas. */
const fetchPhoto = (url: string): Promise<Buffer | null> => fetchBuffer(url, { timeoutMs: 20_000, retries: 1, unthrottled: true });

const photoName = (photo: PreparedPhoto): string => photo.url.slice(PUBLIC_PHOTOS_BASE.length);

/** Cada foto con su rótulo («Foto 0»): el modelo cita las fotos por ese número. */
const labelled = (photos: PreparedPhoto[]) => photos.map((photo, index) => ({ data: photo.data, mimeType: photo.mimeType, label: computerPhotoLabel(index) }));

async function askClaude(photos: PreparedPhoto[]): Promise<ModelAnswer | null> {
  const reply = await askClaudeWithImages(computerPhotosPrompt(photos.length), labelled(photos), {
    system: COMPUTER_PHOTOS_SYSTEM,
    schema: COMPUTER_PHOTOS_JSON_SCHEMA,
    cacheSystem: true,
    effort: "low",
    maxTokens: 2_500,
    timeoutMs: 90_000,
  });
  if (!reply || reply.value === undefined) return null;
  return { raw: reply.value, model: reply.model, costUsd: reply.costUsd, usage: reply.usage };
}

/** La misma pregunta a Gemini. Su cupo no se cobra: costo 0, y por eso su tope es de avisos y no de plata. */
async function askGemini(photos: PreparedPhoto[]): Promise<ModelAnswer | null> {
  const raw = await askJSONWithImages<unknown>(computerPhotosPrompt(photos.length), labelled(photos), COMPUTER_PHOTOS_JSON_SCHEMA, {
    system: COMPUTER_PHOTOS_SYSTEM,
    maxOutputTokens: 2_500,
    timeoutMs: 90_000,
  });
  return raw === null ? null : { raw, model: GEMINI_MODEL, costUsd: 0, usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
}

async function main(): Promise<void> {
  if (process.env.COMPUTADORAS_PHOTOS_ENABLED === "0") {
    console.log(`${TAG} apagado (COMPUTADORAS_PHOTOS_ENABLED=0)`);
    return;
  }
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const dryRun = flag("dry-run") !== null;
  const probeArg = flag("probe");
  const probe = probeArg === null ? 0 : Math.max(1, Number(probeArg) || 3);
  const asker = createPhotoAsker({
    claudeAvailable: anthropicConfigured,
    askClaude,
    geminiConfigured,
    askGemini,
    geminiMax: process.env.COMPUTADORAS_PHOTOS_GEMINI_MAX === "0" ? 0 : number("COMPUTADORAS_PHOTOS_GEMINI_MAX", 10),
  });
  if (!dryRun && !asker.available()) {
    console.log(`${TAG} sin clave de Claude ni de Gemini utilizable: la corrida no hace nada`);
    return;
  }
  await appConnection().asPromise();
  const now = new Date();
  const max = probe || number("COMPUTADORAS_PHOTOS_MAX", 40);
  const monthlyUsd = number("COMPUTADORAS_PHOTOS_MONTHLY_USD", 3);
  const spentUsd = await monthSpendUsd(now);
  if (!dryRun && !probe && spentUsd >= monthlyUsd) {
    console.log(`${TAG} tope del mes alcanzado: ~US$ ${spentUsd.toFixed(2)} de ${monthlyUsd}`);
    await savePhotoRunMeta({ finishedAt: now.toISOString(), stop: "budget", monthUsd: spentUsd, monthlyUsd }, now);
    return;
  }

  // La cola sale de lo CRUDO y no del catálogo: una máquina que el directorio retiene por no tener
  // ni una pieza declarada («PC Gamer — $ 650») es justo la que una foto puede resolver.
  const freshCut = dayOf(new Date(now.getTime() - COMPUTER_FRESH_DAYS * 86_400_000));
  const raws = (await loadRawListings(freshCut)).filter((raw) => raw.source === "facebook");
  const details = await loadFacebookDetails(raws.map((raw) => raw.sourceId));
  const listings = readListings(raws, details);
  // Sólo con la ficha ya leída: la descripción es gratis y suele traer las piezas; la foto se paga.
  const needy = listings.filter(({ detail, specs }) => !!detail?.found && photoNeed(specs) > 0);
  const [galleries, reads] = await Promise.all([loadItemPhotos(needy.map(({ raw }) => raw.sourceId)), loadPhotoReads()]);
  const queue = buildPhotoQueue({ listings: needy, galleries, reads, freshCut, now });
  const scanned = {
    facebook: raws.length,
    sinDatos: needy.filter(({ specs }) => photoNeed(specs) === 1).length,
    incompletos: needy.filter(({ specs }) => photoNeed(specs) === 2).length,
    conFotosCopiadas: needy.filter(({ raw }) => galleries.has(raw.sourceId)).length,
  };
  console.log(`${TAG} cola ${queue.length} ${JSON.stringify(scanned)}; mes ~US$ ${spentUsd.toFixed(4)} de ${monthlyUsd}`);
  if (dryRun) {
    for (const subject of queue.slice(0, 10)) console.log(`  ${subject.slug.padEnd(24)} ${subject.kind.padEnd(10)} falta ${subject.need} · ${subject.photos.length} fotos · ${subject.firstSeen}`);
    return;
  }

  const results: Array<Record<string, unknown>> = [];
  let withSpecs = 0;
  const summary = await runVisionQueue<PhotoQueueSubject, NormalizedPhotoRead>({
    // Un poco más de lo que se va a mirar: algunos no tienen fotos utilizables y se saltean gratis.
    subjects: queue.slice(0, Math.ceil(max * 1.5)),
    prepare: (subject) => preparePhotos(subject.photos.map((name) => PUBLIC_PHOTOS_BASE + name), { max: PHOTOS_PER_LISTING, maxAttempts: PHOTOS_PER_LISTING, fetcher: fetchPhoto }),
    ask: (_subject, photos) => asker.ask(photos),
    normalize: normalizePhotoRead,
    minPhotos: 1,
    modelAvailable: asker.available,
    save: async (row) => {
      const sent = row.sent.map(photoName);
      const accepted = photoSpecsOf({ findings: row.result.findings, sent }, row.subject.kind);
      if (accepted) withSpecs++;
      if (probe) {
        results.push({ slug: row.subject.slug, kind: row.subject.kind, sent, ...row.result, accepted, costUsd: row.answer.costUsd, usage: row.answer.usage });
        return;
      }
      await savePhotoRead(
        { slug: row.subject.slug, version: COMPUTER_PHOTOS_VERSION, readAt: new Date().toISOString(), found: true, photoSig: row.subject.photoSig, sent, kinds: row.result.kinds, findings: row.result.findings, modelId: row.answer.model },
        row.answer.costUsd,
        new Date()
      );
    },
    fail: async (subject, reason, costUsd) => {
      if (probe) {
        results.push({ slug: subject.slug, failed: reason, costUsd });
        return;
      }
      await savePhotoFailure(subject, reason, costUsd, new Date(), COMPUTER_PHOTOS_VERSION);
    },
    max,
    deadline: Date.now() + number("COMPUTADORAS_PHOTOS_MINUTES", 8) * 60_000,
    monthlyUsd: probe ? Number.POSITIVE_INFINITY : monthlyUsd,
    spentUsd,
  });
  if (probe) {
    console.log(JSON.stringify({ summary, withSpecs, gemini: asker.geminiUsed(), results }, null, 2));
    return;
  }
  // La poda es limpieza: si falla, la corrida ya guardó lo que leyó y no tiene por qué salir con 1.
  const pruned = await prunePhotoReads(
    now,
    raws.map((raw) => raw.slug)
  ).catch((error) => {
    console.warn(`${TAG} no se pudo podar: ${error instanceof Error ? error.message : error}`);
    return 0;
  });
  const monthUsd = spentUsd + summary.costUsd;
  const finishedAt = new Date();
  const gemini = asker.geminiUsed();
  await savePhotoRunMeta({ finishedAt: finishedAt.toISOString(), ...summary, withSpecs, gemini, queued: queue.length, scanned, pruned, monthUsd, monthlyUsd }, finishedAt);
  console.log(`${TAG} ${JSON.stringify({ ...summary, withSpecs, gemini, queued: queue.length, pruned, monthUsd: Math.round(monthUsd * 1e4) / 1e4 })}`);
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async (error) => {
    console.error(`${TAG} fallo`, error instanceof Error ? error.message : error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
