// What each tool does, apart from the MCP plumbing (index.ts), so it can be tested with fakes.
//
// Everything reads public pages over plain HTTP from the machine the server runs on: the creator
// embed for a channel, the video page for one video (classes/tiktok/detail.ts) and its automatic
// transcript. Videos are downloaded only to take frames or the audio (deleted at once) or into
// .scratch/tiktok/ when asked. The only thing sent anywhere is that audio, to OpenAI's speech model,
// and only when TikTok publishes no transcript and a key is configured (whisper.ts).
import { mkdir, readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { readChannel, type ChannelRead } from "../../classes/rentalreactions/embed";
import {
  downloadVideo,
  extractAudio,
  extractSheets,
  ffmpegAvailable,
  withTempDir,
  type SheetLayout,
} from "../../classes/rentalreactions/video";
import { resolveTiktokUrl } from "../../classes/rentals/sources/tiktok/page";
import { readVideoDetail, type VideoDetail } from "../../classes/tiktok/detail";
import { fetchTranscript, type TranscriptCue } from "../../classes/tiktok/transcript";
import { openaiKey, WHISPER_MAX_SECONDS, whisperTranscribe } from "./whisper";

export const REPO_ROOT = resolve(__dirname, "..", "..");
export const DOWNLOAD_DIR = join(REPO_ROOT, ".scratch", "tiktok");
export const SITE_BASE_URL = (process.env.SITE_BASE_URL || "https://cambio-uruguay.com").replace(/\/$/, "");

/** A transcript longer than this is cut: a 10-minute video is ~9.000 characters. */
const MAX_TRANSCRIPT_CHARS = 30_000;
/** At most this many contact sheets per video (6 frames each). */
const MAX_SHEETS = 6;

export class ToolError extends Error {}

/** What the speech model heard, or why it was not asked. */
export type SpeechResult = { cues: TranscriptCue[] } | { note: string };

export interface Deps {
  readChannel: typeof readChannel;
  resolveUrl: typeof resolveTiktokUrl;
  readDetail: typeof readVideoDetail;
  fetchTranscript: typeof fetchTranscript;
  /** The fallback when TikTok publishes no transcript: the audio through Whisper. */
  speechToText: (detail: VideoDetail) => Promise<SpeechResult>;
  fetch: typeof fetch;
}

async function whisperFromVideo(detail: VideoDetail): Promise<SpeechResult> {
  const key = await openaiKey();
  if (!key) return { note: "No hay clave de OpenAI (OPENAI_ENV_FILE u OPENAI_API_KEY en el env del servidor), así que no se transcribió el audio." };
  if (!detail.playAddr) return { note: "TikTok no dio un archivo de video: suele ser un carrusel de fotos (el texto está en las imágenes) o un video borrado." };
  if (detail.durationSec && detail.durationSec > WHISPER_MAX_SECONDS) {
    return { note: `El video dura más de ${String(WHISPER_MAX_SECONDS / 60)} minutos: no se transcribe el audio.` };
  }
  if (!(await ffmpegAvailable())) return { note: "ffmpeg no está en el PATH: no se pudo sacar el audio para transcribirlo." };
  try {
    return await withTempDir(async (dir): Promise<SpeechResult> => {
      const file = join(dir, "video.mp4");
      if (!(await downloadVideo(detail.playAddr!, file, fetch, detail.playCookie))) return { note: "No se pudo bajar el video para transcribir el audio." };
      const audio = await extractAudio(file, dir);
      if (!audio) return { note: "El video no tiene audio que transcribir." };
      const cues = await whisperTranscribe(await readFile(audio), key);
      return cues.length ? { cues } : { note: "Whisper no reconoció habla en el audio." };
    });
  } catch (error) {
    return { note: `La transcripción con Whisper falló: ${error instanceof Error ? error.message : String(error)}.` };
  }
}

export const realDeps: Deps = {
  readChannel,
  resolveUrl: resolveTiktokUrl,
  readDetail: readVideoDetail,
  fetchTranscript,
  speechToText: whisperFromVideo,
  fetch,
};

const clock = (seconds: number): string => {
  const s = Math.floor(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export async function channelVideos(handle: string, deps: Deps = realDeps): Promise<ChannelRead> {
  const clean = handle.trim().replace(/^@/, "").replace(/^https:\/\/www\.tiktok\.com\/@/, "").replace(/[/?#].*$/, "");
  const read = await deps.readChannel(clean);
  if (read.failure && !read.videos.length) throw new ToolError(`No se pudo leer @${clean}: ${read.failure}`);
  return read;
}

async function detailOf(url: string, deps: Deps): Promise<VideoDetail> {
  const canonical = await deps.resolveUrl(url);
  if (!canonical) throw new ToolError("No es la URL de un video de TikTok (https://www.tiktok.com/@cuenta/video/<id> o vt.tiktok.com/…).");
  const detail = await deps.readDetail(canonical);
  if (!detail) throw new ToolError(`TikTok no devolvió los datos del video (${canonical}). Puede estar borrado o privado.`);
  return detail;
}

export interface VideoReport {
  detail: Omit<VideoDetail, "playAddr" | "playCookie" | "subtitles">;
  transcript: { language: string; source: string; text: string; truncated: boolean } | null;
  /** Why there is no transcript, when there is none. */
  transcriptNote: string | null;
}

export async function videoReport(url: string, withTimestamps: boolean, deps: Deps = realDeps): Promise<VideoReport> {
  const detail = await detailOf(url, deps);
  const { playAddr: _signed, playCookie: _session, subtitles, ...rest } = detail;
  const transcript = (cues: TranscriptCue[], language: string, source: string): VideoReport["transcript"] => {
    const full = cues.map(cue => (withTimestamps ? `[${clock(cue.start)}] ${cue.text}` : cue.text)).join(withTimestamps ? "\n" : " ");
    return { language, source, text: full.slice(0, MAX_TRANSCRIPT_CHARS), truncated: full.length > MAX_TRANSCRIPT_CHARS };
  };
  const track = subtitles[0];
  const cues: TranscriptCue[] | null = track ? await deps.fetchTranscript(track) : null;
  if (track && cues) return { detail: rest, transcript: transcript(cues, track.language, track.source), transcriptNote: null };
  const missing = track
    ? "La transcripción de TikTok existe pero no se pudo bajar (enlace vencido)."
    : "TikTok no publicó transcripción para este video (sin voz, o subtítulos desactivados).";
  const speech = await deps.speechToText(detail);
  if ("cues" in speech) {
    return {
      detail: rest,
      transcript: transcript(speech.cues, "es", "whisper"),
      transcriptNote: `${missing} Esta la hizo Whisper (OpenAI) con el audio: verificá cifras y nombres propios.`,
    };
  }
  return { detail: rest, transcript: null, transcriptNote: `${missing} ${speech.note}` };
}

/** Seconds between frames so the whole video fits in MAX_SHEETS sheets of 6. */
export function frameStep(durationSec: number | null, requested?: number): number {
  if (requested && requested > 0) return Math.max(1, Math.round(requested));
  if (!durationSec) return 3;
  return Math.max(1, Math.ceil(durationSec / (MAX_SHEETS * 6)));
}

export interface FramesResult {
  url: string;
  everySec: number;
  sheets: Buffer[];
}

export async function videoFrames(url: string, everySec: number | undefined, deps: Deps = realDeps): Promise<FramesResult> {
  if (!(await ffmpegAvailable())) throw new ToolError("ffmpeg no está instalado o no está en el PATH (FFMPEG_PATH lo cambia).");
  const detail = await detailOf(url, deps);
  if (!detail.playAddr) throw new ToolError("TikTok no dio el archivo del video.");
  const step = frameStep(detail.durationSec, everySec);
  const layout: SheetLayout = { everySec: step, cols: 3, rows: 2, cellWidth: 360 };
  const sheets = await withTempDir(async dir => {
    const file = join(dir, "video.mp4");
    if (!(await downloadVideo(detail.playAddr!, file, deps.fetch, detail.playCookie))) throw new ToolError("No se pudo bajar el video (enlace vencido o más de 80 MB).");
    return extractSheets(file, dir, layout);
  });
  if (!sheets.length) throw new ToolError("ffmpeg no pudo sacar cuadros del video.");
  return { url: detail.post.url, everySec: step, sheets: sheets.slice(0, MAX_SHEETS) };
}

export async function downloadToScratch(url: string, deps: Deps = realDeps, dir = DOWNLOAD_DIR): Promise<{ path: string; bytes: number }> {
  const detail = await detailOf(url, deps);
  if (!detail.playAddr) throw new ToolError("TikTok no dio el archivo del video.");
  await mkdir(dir, { recursive: true });
  const path = join(dir, `${detail.post.author.uniqueId}-${detail.post.id}.mp4`);
  if (!(await downloadVideo(detail.playAddr, path, deps.fetch, detail.playCookie))) throw new ToolError("No se pudo bajar el video (enlace vencido o más de 80 MB).");
  return { path, bytes: (await stat(path)).size };
}

interface SiteSearchAnswer {
  pages?: Array<{ title?: string; description?: string; type?: string; section?: string; url?: string }>;
  content?: Array<{ title?: string; url?: string; crawledAt?: string | null; passages?: Array<{ heading?: string; text?: string }> }>;
  indexedAt?: string | null;
}

export interface Coverage {
  query: string;
  pages: Array<{ title: string; url: string; type: string; section: string }>;
  /** Pages whose text matches, with the matching passages (BM25 over the nightly crawl). */
  passages: Array<{ title: string; url: string; crawledAt: string | null; excerpts: string[] }>;
  indexedAt: string | null;
}

/** What the site already says about a topic: the header search and the nightly RAG passages. */
export async function siteCoverage(query: string, deps: Deps = realDeps): Promise<Coverage> {
  const q = query.replace(/\s+/g, " ").trim();
  if (q.length < 2 || q.length > 200) throw new ToolError("La consulta va de 2 a 200 caracteres.");
  const response = await deps.fetch(`${SITE_BASE_URL}/api/site/search?q=${encodeURIComponent(q)}&limit=8`, {
    headers: { accept: "application/json", "user-agent": "tiktok-mcp (cambio-uruguay, privado)" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new ToolError(`La búsqueda del sitio contestó ${response.status}.`);
  const data = (await response.json()) as SiteSearchAnswer;
  return {
    query: q,
    pages: (data.pages ?? []).map(p => ({ title: p.title ?? "", url: p.url ?? "", type: p.type ?? "", section: p.section ?? "" })),
    passages: (data.content ?? []).map(c => ({
      title: c.title ?? "",
      url: c.url ?? "",
      crawledAt: c.crawledAt ?? null,
      excerpts: (c.passages ?? []).slice(0, 3).map(p => `${p.heading ? `${p.heading}: ` : ""}${(p.text ?? "").slice(0, 400)}`),
    })),
    indexedAt: data.indexedAt ?? null,
  };
}
