// What the OMEN 15 reads for the TikTok demand queue (docs/app/TIKTOK_DEMAND.md): the latest videos
// of each curated account, with reach and transcript, shaped as the app's ingest route expects
// (app/server/utils/tiktokDemandIngest.ts). Pure apart from the injected readers, so it is tested in
// the root suite (tests/tiktok/collector.test.ts).
import type { ChannelRead } from "../../classes/tiktok/creator";
import type { VideoDetail } from "../../classes/tiktok/detail";
import type { SubtitleTrack, TranscriptCue } from "../../classes/tiktok/transcript";

/** Videos younger than this get their reach re-read on every run; older ones are left alone. */
export const REFRESH_DAYS = 14;
/** The state forgets videos older than this (the queue only looks at 45 days). */
export const KEEP_DAYS = 60;
const MAX_TRANSCRIPT = 30_000;

export interface CollectorState {
  /** videoId → createTime of every video already posted with its transcript. */
  seen: Record<string, number>;
}

export interface CollectDeps {
  readChannel: (handle: string) => Promise<ChannelRead>;
  readDetail: (url: string) => Promise<VideoDetail | null>;
  fetchTranscript: (track: SubtitleTrack) => Promise<TranscriptCue[] | null>;
  /**
   * The fallback when TikTok publishes no track or it expired: what the audio says (Whisper on the
   * OMEN 15, speech.ts). null = not asked or nothing heard; the video keeps its "none"/"expired".
   */
  speechToText?: (detail: VideoDetail) => Promise<TranscriptCue[] | null>;
  sleep: (ms: number) => Promise<void>;
  now: () => Date;
}

export interface CollectedVideo {
  id: string;
  handle: string;
  caption: string;
  createTime: number;
  durationSec: number | null;
  plays: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  country: string | null;
  suggestedSearches: string[];
  hashtags: string[];
  /** Only on a first reading; a refresh leaves it out so the stored transcript stays. */
  transcript?: { language: string; source: string; text: string } | null;
  transcriptStatus?: "ok" | "none" | "expired" | "unread";
}

export interface ChannelReport {
  handle: string;
  videos: number;
  failure: string | null;
}

export interface CollectResult {
  videos: CollectedVideo[];
  channels: ChannelReport[];
  state: CollectorState;
}

const clock = (seconds: number): string => {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** `[m:ss] text` per cue: the analysis cites the second a figure is said. */
export const stampedTranscript = (cues: TranscriptCue[]): string =>
  cues.map(cue => `[${clock(cue.start)}] ${cue.text}`).join("\n").slice(0, MAX_TRANSCRIPT);

export async function collect(
  handles: readonly string[],
  previous: CollectorState,
  deps: CollectDeps,
  pauseMs = 1_500,
): Promise<CollectResult> {
  const nowSec = Math.floor(deps.now().getTime() / 1000);
  const seen: Record<string, number> = {};
  for (const [id, createTime] of Object.entries(previous.seen ?? {})) {
    if (nowSec - createTime <= KEEP_DAYS * 86_400) seen[id] = createTime;
  }
  const videos: CollectedVideo[] = [];
  const channels: ChannelReport[] = [];

  for (const handle of handles) {
    const read = await deps.readChannel(handle);
    channels.push({ handle, videos: read.videos.length, failure: read.failure });
    await deps.sleep(pauseMs);
    for (const video of read.videos) {
      const known = seen[video.id] !== undefined;
      if (known && nowSec - video.createTime > REFRESH_DAYS * 86_400) continue;
      const detail = await deps.readDetail(video.url);
      await deps.sleep(pauseMs);
      const row: CollectedVideo = {
        id: video.id,
        handle,
        caption: detail?.post.lines.join(" ") || video.caption,
        createTime: video.createTime,
        durationSec: detail?.durationSec ?? null,
        plays: detail?.stats.plays ?? video.plays,
        likes: detail?.stats.likes ?? null,
        comments: detail?.stats.comments ?? null,
        shares: detail?.stats.shares ?? null,
        saves: detail?.stats.saves ?? null,
        country: detail?.country ?? null,
        suggestedSearches: detail?.suggestedSearches ?? [],
        hashtags: detail?.post.hashtags ?? [],
      };
      if (!known) {
        // A page TikTok did not serve (challenge, network) is posted without transcript and NOT
        // marked as seen: the next run tries the transcript again.
        if (!detail) {
          row.transcript = null;
          row.transcriptStatus = "unread";
        } else {
          const track = detail.subtitles[0];
          const cues = track ? await deps.fetchTranscript(track) : null;
          row.transcript = track && cues?.length ? { language: track.language, source: track.source, text: stampedTranscript(cues) } : null;
          row.transcriptStatus = !track ? "none" : row.transcript ? "ok" : "expired";
          if (!row.transcript && deps.speechToText) {
            const heard = await deps.speechToText(detail);
            if (heard?.length) {
              row.transcript = { language: "es", source: "whisper", text: stampedTranscript(heard) };
              row.transcriptStatus = "ok";
            }
          }
          seen[video.id] = video.createTime;
        }
      }
      videos.push(row);
    }
  }
  return { videos, channels, state: { seen } };
}
