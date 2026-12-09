// The automatic transcript TikTok publishes for a video (speech recognition, `Source: ASR`).
//
// Measured 2026-12-09: the `itemStruct` of a video page lists it under `video.subtitleInfos`, a
// signed WebVTT URL that a plain GET with a tiktok.com Referer downloads (a 3:49 video: 95 cues in
// Spanish). It is what the video SAYS, free and without a speech model. The URL expires in hours:
// read it in the same run, never store it.
import { TIKTOK_HEADERS } from "../rentals/sources/tiktok/page";

export interface SubtitleTrack {
  /** As TikTok writes it: `spa-ES`, `eng-US`… */
  language: string;
  /** `ASR` (speech recognition) or `MT` (machine translation of another track). */
  source: string;
  url: string;
}

export interface TranscriptCue {
  /** Seconds from the start. */
  start: number;
  text: string;
}

const HTTPS = /^https:\/\/[^\s"'<>]+$/;
const text = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max).trim() : "");

/** The WebVTT tracks of a video, the original speech first and Spanish before anything else. */
export function subtitleTracks(video: unknown): SubtitleTrack[] {
  const list = (video as { subtitleInfos?: unknown } | null)?.subtitleInfos;
  if (!Array.isArray(list)) return [];
  const tracks: SubtitleTrack[] = [];
  for (const raw of list) {
    const info = raw as { LanguageCodeName?: unknown; Source?: unknown; Url?: unknown; Format?: unknown } | null;
    const url = text(info?.Url, 4_096);
    if (!HTTPS.test(url) || text(info?.Format, 20).toLowerCase() !== "webvtt") continue;
    tracks.push({ language: text(info?.LanguageCodeName, 20), source: text(info?.Source, 20), url });
  }
  const rank = (t: SubtitleTrack) => (t.source === "ASR" ? 0 : 2) + (t.language.startsWith("spa") ? 0 : 1);
  return tracks.sort((a, b) => rank(a) - rank(b));
}

const TIMING = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s+-->/;

/** Cues of a WebVTT file: start second and text, without headers, cue numbers or markup. */
export function parseWebVtt(vtt: string): TranscriptCue[] {
  const cues: TranscriptCue[] = [];
  const blocks = String(vtt || "").replace(/\r/g, "").split(/\n{2,}/);
  for (const block of blocks) {
    const lines = block.split("\n");
    const at = lines.findIndex(line => TIMING.test(line));
    if (at < 0) continue;
    const m = TIMING.exec(lines[at]!)!;
    const start = Number(m[1] || 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]!.padEnd(3, "0")) / 1000;
    const body = lines
      .slice(at + 1)
      .join(" ")
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (body) cues.push({ start, text: body });
  }
  return cues;
}

/** The transcript as plain text, one cue after another. */
export const transcriptText = (cues: TranscriptCue[]): string => cues.map(cue => cue.text).join(" ");

/** The cues of a track, or null when the signed URL no longer answers. */
export async function fetchTranscript(track: SubtitleTrack, fetchImpl: typeof fetch = fetch): Promise<TranscriptCue[] | null> {
  try {
    const response = await fetchImpl(track.url, {
      headers: { "user-agent": TIKTOK_HEADERS["user-agent"]!, referer: "https://www.tiktok.com/" },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) return null;
    const body = await response.text();
    return body.startsWith("WEBVTT") ? parseWebVtt(body) : null;
  } catch {
    return null;
  }
}
