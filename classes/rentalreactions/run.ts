// La corrida: por cada canal, sus últimos videos del segmento que todavía no se miraron; por cada
// video, leerlo, buscar candidatos y comparar fotos. Todo lo que toca red, ffmpeg, modelo o base
// entra inyectado (`ReactionDeps`), así el orden de las decisiones se prueba sin nada de eso.
import type { ReactionChannel } from "./channels";
import type { ChannelRead, ChannelVideo } from "./embed";
import { titleFromCaption } from "./embed";
import { candidateQuery, listingDepartment, normalizeListings, rankCandidates, type Candidate, type CandidateRow, type VideoListing } from "./match";
import type { CompareVerdict } from "./schema";
import { READ_SCHEMA_VERSION } from "./schema";
import { isDue, type StoredSegment, type VideoDoc, type VideoState } from "./store";
import type { SheetLayout } from "./video";

/** Lo que vive mientras se procesa UN video (el archivo bajado y sus cuadros). */
export interface OpenVideo {
  durationSec: number;
  sheets: Buffer[];
  frame(second: number): Promise<Buffer | null>;
}

export interface ReadAnswer {
  raw: unknown;
  model: string;
  costUsd: number;
}

export interface CompareAnswer {
  verdict: CompareVerdict;
  reason: string;
  costUsd: number;
}

export interface ConfirmResult {
  /** Sólo true vincula. */
  ok: boolean;
  /** Los detalles que coinciden, en una línea. */
  reason: string;
  costUsd: number;
}

export interface Photo {
  data: Buffer;
  mimeType: string;
}

export interface ReactionDeps {
  readChannel(handle: string): Promise<ChannelRead>;
  loadStates(ids: string[]): Promise<Map<string, VideoState>>;
  /** Abre el video (bajar + hojas) y llama a `work`; null si no se pudo bajar o leer. */
  withVideo<T>(video: ChannelVideo, work: (open: OpenVideo) => Promise<T>): Promise<T | { failure: string }>;
  read(open: OpenVideo, layout: SheetLayout): Promise<ReadAnswer | null>;
  findRows(query: Record<string, unknown>): Promise<CandidateRow[]>;
  /** Las fotos del candidato, bajadas y achicadas una vez para las dos preguntas. */
  photosOf(candidate: Candidate): Promise<Photo[]>;
  /** Primera pasada, barata: descarta los «distinto». */
  screen(frames: Buffer[], photos: Photo[]): Promise<CompareAnswer | null>;
  /** Segunda, con un modelo más fuerte: lo único que vincula (schema.ts, `confirmed`). */
  confirm(frames: Buffer[], photos: Photo[]): Promise<ConfirmResult | null>;
  saveVideo(doc: VideoDoc): Promise<void>;
  saveFailure(id: string, video: ChannelVideo, channel: ReactionChannel, failure: string, costUsd: number, previous: VideoState | undefined): Promise<void>;
  log(line: string): void;
}

export interface RunOptions {
  channels: readonly ReactionChannel[];
  now: Date;
  layout: SheetLayout;
  /** Videos por corrida, entre todos los canales. */
  maxVideos: number;
  /** Lo que queda del tope del mes; la corrida no empieza un video si no alcanza para uno. */
  budgetUsd: number;
  /** Lo que cuesta, a lo sumo, un video (lectura + comparaciones): debajo de eso no se empieza. */
  perVideoUsd: number;
}

export interface RunSummary {
  channels: Array<{ id: string; videos: number; segment: number; due: number; failure: string | null }>;
  read: number;
  failed: number;
  listings: number;
  matched: number;
  costUsd: number;
  stop: "done" | "budget" | "max";
}

const idOf = (video: ChannelVideo): string => `tiktok:${video.id}`;

async function segmentFor(
  listing: VideoListing,
  channel: ReactionChannel,
  videoDate: Date,
  open: OpenVideo,
  deps: ReactionDeps,
): Promise<{ segment: StoredSegment; costUsd: number }> {
  const segment: StoredSegment = {
    startSec: Math.round(listing.startSec),
    endSec: Math.round(listing.endSec),
    overlayText: listing.overlayText,
    neighborhood: listing.neighborhood,
    bedrooms: listing.bedrooms,
    price: listing.price,
    commonExpenses: listing.commonExpenses,
    currency: listing.currency,
    listingText: listing.listingText,
    candidates: 0,
    compared: 0,
    confirmed: 0,
    matches: [],
  };
  const query = candidateQuery(listing, listingDepartment(listing, channel.department), videoDate);
  if (!query) return { segment, costUsd: 0 };
  const rows = await deps.findRows(query);
  const candidates = rankCandidates(listing, rows);
  segment.candidates = candidates.length;
  if (!candidates.length) return { segment, costUsd: 0 };
  const frames: Buffer[] = [];
  for (const second of listing.propertySeconds.slice(0, 3)) {
    const frame = await open.frame(second);
    if (frame) frames.push(frame);
  }
  if (!frames.length) return { segment, costUsd: 0 };
  let costUsd = 0;
  for (const candidate of candidates) {
    const photos = await deps.photosOf(candidate);
    if (!photos.length) continue;
    const answer = await deps.screen(frames, photos);
    if (!answer) continue;
    segment.compared++;
    costUsd += answer.costUsd;
    // «no_se» también se confirma: Haiku duda de pares que el modelo fuerte resuelve.
    if (answer.verdict === "distinto") continue;
    const check = await deps.confirm(frames, photos);
    if (!check) continue;
    segment.confirmed++;
    costUsd += check.costUsd;
    if (check.ok) {
      segment.matches.push({ key: candidate.key, listingIds: candidate.listingIds, signals: candidate.signals, reason: check.reason.slice(0, 300) });
    }
  }
  return { segment, costUsd };
}

export async function runReactions(options: RunOptions, deps: ReactionDeps): Promise<RunSummary> {
  const summary: RunSummary = { channels: [], read: 0, failed: 0, listings: 0, matched: 0, costUsd: 0, stop: "done" };
  let started = 0;
  for (const channel of options.channels) {
    const read = await deps.readChannel(channel.tiktok);
    const segment = read.videos.filter(video => channel.captionMatch.test(video.caption));
    const states = await deps.loadStates(segment.map(idOf));
    // El más viejo primero: los videos salen en orden y el embed sólo muestra los últimos ~10.
    const due = segment.filter(video => isDue(states.get(idOf(video)), options.now)).sort((a, b) => a.createTime - b.createTime);
    summary.channels.push({ id: channel.id, videos: read.videos.length, segment: segment.length, due: due.length, failure: read.failure });
    if (read.failure) deps.log(`[rental-reactions] ${channel.id}: ${read.failure}`);
    for (const video of due) {
      if (started >= options.maxVideos) {
        summary.stop = "max";
        return summary;
      }
      if (options.budgetUsd - summary.costUsd < options.perVideoUsd) {
        summary.stop = "budget";
        return summary;
      }
      started++;
      const id = idOf(video);
      const videoDate = new Date(video.createTime * 1000);
      let spent = 0;
      const result = await deps.withVideo(video, async open => {
        const answer = await deps.read(open, options.layout);
        if (!answer) return { failure: "el modelo no leyó el video" } as const;
        spent += answer.costUsd;
        const listings = normalizeListings(answer.raw, options.layout, open.sheets.length, open.durationSec);
        const segments: StoredSegment[] = [];
        for (const listing of listings) {
          const out = await segmentFor(listing, channel, videoDate, open, deps);
          spent += out.costUsd;
          segments.push(out.segment);
        }
        return { segments, model: answer.model, durationSec: open.durationSec };
      });
      summary.costUsd += spent;
      if ("failure" in result) {
        summary.failed++;
        deps.log(`[rental-reactions] ${id}: ${result.failure}`);
        await deps.saveFailure(id, video, channel, result.failure, spent, states.get(id));
        continue;
      }
      const matches = result.segments.flatMap(item => item.matches);
      const doc: VideoDoc = {
        _id: id,
        network: "tiktok",
        videoId: video.id,
        url: video.url,
        channelId: channel.id,
        channel: { name: channel.name, tiktok: channel.tiktok, instagram: channel.instagram, blurb: channel.blurb },
        publishedAt: videoDate.toISOString(),
        caption: video.caption.slice(0, 1_000),
        title: titleFromCaption(video.caption),
        durationSec: Math.round(result.durationSec),
        segments: result.segments,
        matchedKeys: [...new Set(matches.map(match => match.key))],
        matchedListingIds: [...new Set(matches.flatMap(match => match.listingIds))],
        ok: true,
        schema: READ_SCHEMA_VERSION,
        model: result.model,
        readAt: options.now.toISOString(),
        costUsd: Math.round(spent * 1e6) / 1e6,
      };
      await deps.saveVideo(doc);
      summary.read++;
      summary.listings += result.segments.length;
      summary.matched += doc.matchedKeys.length;
      deps.log(
        `[rental-reactions] ${id} «${doc.title}»: ${result.segments.length} avisos, ` +
          `${doc.matchedKeys.length} en el directorio (${doc.matchedKeys.join(", ") || "ninguno"}), ~US$ ${spent.toFixed(4)}`,
      );
    }
  }
  return summary;
}
