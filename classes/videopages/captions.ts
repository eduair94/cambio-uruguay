// Lo que se dice en un video de YouTube: sus subtítulos, los del autor o los automáticos.
//
// Lo corre la OMEN 15 (tiktok-mcp/src/texts.ts) y no el servidor: medido el 1/1/2027, desde una casa contestan 13 de
// 13 videos en 0,3 s y desde el VPS YouTube pide iniciar sesión en 3 de 3. También desde una casa hay un tope: unas
// decenas de pistas seguidas y contesta 429 a todas por un rato. Por eso van de a pocas, y el primer 429 corta.
import type { TranscriptCue } from "../tiktok/transcript";

const PLAYER = "https://www.youtube.com/youtubei/v1/player?prettyPrint=false";
const CLIENT = { clientName: "ANDROID", clientVersion: "20.10.38", androidSdkVersion: 34, hl: "es", gl: "UY" };
const USER_AGENT = "com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip";
const VIDEO_ID = /^[\w-]{11}$/;

export interface YoutubeCaptions {
  /** `blocked`: YouTube no le contesta a esta máquina, no es cosa del video. */
  status: "ok" | "none" | "failed" | "blocked";
  language: string;
  cues: TranscriptCue[];
  durationSec: number | null;
}

interface Track {
  baseUrl?: string;
  languageCode?: string;
  kind?: string;
}

/** La pista en español: primero la que escribió el autor, después la automática. */
export function spanishTrack(tracks: unknown): Track | null {
  const spanish = (Array.isArray(tracks) ? (tracks as Track[]) : []).filter(track => /^es(?:-|$)/.test(track?.languageCode ?? "") && /^https:\/\/www\.youtube\.com\//.test(track.baseUrl ?? ""));
  return spanish.find(track => track.kind !== "asr") ?? spanish[0] ?? null;
}

/** El formato `json3` de YouTube: eventos con su milisegundo y pedazos de texto. */
export function cuesFromJson3(body: unknown): TranscriptCue[] {
  const events = (body as { events?: unknown } | null)?.events;
  if (!Array.isArray(events)) return [];
  return events.flatMap((event: { tStartMs?: unknown; segs?: Array<{ utf8?: unknown }> }) => {
    const text = (Array.isArray(event?.segs) ? event.segs : []).map(seg => String(seg?.utf8 ?? "")).join("").replace(/\s+/g, " ").trim();
    return text ? [{ start: Math.max(0, Number(event.tStartMs) || 0) / 1000, text }] : [];
  });
}

const clock = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

/** `[m:ss] texto`, con una marca cada `every` segundos: el que resume cita la marca, no la palabra. */
export function markedText(cues: readonly TranscriptCue[], every: number): string {
  const lines: string[] = [];
  let since = -Infinity;
  for (const cue of cues) {
    if (cue.start - since >= every || !lines.length) {
      lines.push(`[${clock(cue.start)}] ${cue.text}`);
      since = cue.start;
    } else lines[lines.length - 1] += ` ${cue.text}`;
  }
  return lines.join("\n");
}

export async function readYoutubeCaptions(videoId: string, fetchImpl: typeof fetch = fetch): Promise<YoutubeCaptions> {
  const result = (status: YoutubeCaptions["status"], rest: Partial<YoutubeCaptions> = {}): YoutubeCaptions =>
    ({ status, language: "", cues: [], durationSec: null, ...rest });
  if (!VIDEO_ID.test(videoId)) return result("none");
  try {
    const response = await fetchImpl(PLAYER, {
      method: "POST",
      headers: { "content-type": "application/json", "user-agent": USER_AGENT },
      body: JSON.stringify({ videoId, context: { client: CLIENT } }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return result(response.status === 403 || response.status === 429 ? "blocked" : "failed");
    const player = (await response.json()) as Record<string, any>;
    const playable = player.playabilityStatus?.status;
    if (playable === "LOGIN_REQUIRED") return result("blocked");
    const durationSec = Number(player.videoDetails?.lengthSeconds) || null;
    const track = spanishTrack(player.captions?.playerCaptionsTracklistRenderer?.captionTracks);
    // Un video que todavía no terminó de procesarse gana sus subtítulos en horas: se vuelve a pedir.
    if (!track) return result(playable === "OK" ? "none" : "failed", { durationSec });
    const captions = await fetchImpl(`${track.baseUrl!.replace(/&fmt=[^&]*/, "")}&fmt=json3`, { headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(20_000) });
    if (captions.status === 429) return result("blocked", { durationSec });
    const cues = captions.ok ? cuesFromJson3(await captions.json()) : [];
    return cues.length ? result("ok", { language: track.languageCode!, cues, durationSec }) : result("failed", { durationSec });
  } catch {
    return result("failed");
  }
}
