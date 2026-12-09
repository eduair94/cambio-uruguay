// What each tool does, apart from the MCP plumbing (index.ts), so it can be tested with fakes.
//
// Everything reads public pages over plain HTTP from the machine the server runs on: the creator
// embed for a channel, the video page for one video (classes/tiktok/detail.ts) and its automatic
// transcript. Videos are downloaded only to take frames (deleted at once) or into .scratch/tiktok/
// when asked; nothing is published or sent anywhere else.
import { mkdir, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { readChannel, type ChannelRead } from "../../classes/rentalreactions/embed";
import {
  downloadVideo,
  extractSheets,
  ffmpegAvailable,
  withTempDir,
  type SheetLayout,
} from "../../classes/rentalreactions/video";
import { resolveTiktokUrl } from "../../classes/rentals/sources/tiktok/page";
import { readVideoDetail, type VideoDetail } from "../../classes/tiktok/detail";
import { fetchTranscript, type TranscriptCue } from "../../classes/tiktok/transcript";

export const REPO_ROOT = resolve(__dirname, "..", "..");
export const DOWNLOAD_DIR = join(REPO_ROOT, ".scratch", "tiktok");
export const SITE_BASE_URL = (process.env.SITE_BASE_URL || "https://cambio-uruguay.com").replace(/\/$/, "");

/** A transcript longer than this is cut: a 10-minute video is ~9.000 characters. */
const MAX_TRANSCRIPT_CHARS = 30_000;
/** At most this many contact sheets per video (6 frames each). */
const MAX_SHEETS = 6;

export class ToolError extends Error {}

export interface Deps {
  readChannel: typeof readChannel;
  resolveUrl: typeof resolveTiktokUrl;
  readDetail: typeof readVideoDetail;
  fetchTranscript: typeof fetchTranscript;
  fetch: typeof fetch;
}

export const realDeps: Deps = {
  readChannel,
  resolveUrl: resolveTiktokUrl,
  readDetail: readVideoDetail,
  fetchTranscript,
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
  const track = subtitles[0];
  if (!track) return { detail: rest, transcript: null, transcriptNote: "TikTok no publicó transcripción para este video (sin voz, o subtítulos desactivados)." };
  const cues: TranscriptCue[] | null = await deps.fetchTranscript(track);
  if (!cues) return { detail: rest, transcript: null, transcriptNote: "La transcripción existe pero no se pudo bajar (enlace vencido): volvé a pedir el video." };
  const full = cues.map(cue => (withTimestamps ? `[${clock(cue.start)}] ${cue.text}` : cue.text)).join(withTimestamps ? "\n" : " ");
  return {
    detail: rest,
    transcript: {
      language: track.language,
      source: track.source,
      text: full.slice(0, MAX_TRANSCRIPT_CHARS),
      truncated: full.length > MAX_TRANSCRIPT_CHARS,
    },
    transcriptNote: null,
  };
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
