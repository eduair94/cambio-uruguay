// Shape of the "videos de economía" snapshot.
//
// Like the trends snapshot, this is a CACHE and not an archive: every row is re-derivable from a
// public YouTube RSS feed, so a failed run is allowed to leave the previous document serving rather
// than blanking the page. Nothing here is unrecomputable the way the prediction ledger is.
//
// What IS ours and not YouTube's: `topics`, `money`, `matchedOn` and `score`. Everything else is
// reproduced verbatim from the feed — we never restate a view count or a date in our own words.

import type { MoneyVerdict } from "../trends/types";

export type { MoneyVerdict };

/** One channel in the curated catalogue. */
export interface VideoChannel {
  /** Stable kebab-case key. Used in the snapshot and in the app; never rendered. */
  id: string;
  /** YouTube's `UC…` id. The RSS feed is addressed by this and nothing else. */
  channelId: string;
  /** Display name. Overwritten at read time with the feed's own <title>. */
  name: string;
  /** `@handle`, for the human-checkable link. Empty when unknown. */
  handle: string;
  /** ISO-ish country tag, or REGIONAL. Drives the "de acá / de afuera" split on the page. */
  country: string;
  kind: "medio" | "creador" | "institucion" | "broker" | "podcast";
  /**
   * True for generalist channels (a TV newscast uploads football and economy into one feed).
   * Their videos must clear the money classifier to be published; a dedicated economy channel's
   * videos are kept even when the title alone says nothing ("Editorial del lunes").
   */
  needsFilter: boolean;
  /** 3 = uruguayo de economía pura · 2 = medio uruguayo o regional excelente · 1 = complemento. */
  weight: 1 | 2 | 3;
  /** One line, in Spanish, saying what this channel adds. Rendered on the page. */
  blurb: string;
}

/**
 * One TikTok account in the curated catalogue (`tiktokChannels.ts`).
 *
 * Separate from {@link VideoChannel} because the address is different (a handle, read through the
 * creator embed, instead of a `UC…` feed id) and because the rules are: every TikTok is vertical
 * and short, the very thing `refresh.ts` drops from YouTube, so these never mix into the YouTube
 * list — they get their own list and their own section.
 */
export interface TiktokChannel {
  id: string;
  /** TikTok `uniqueId`, without the `@`. The embed is addressed by this and nothing else. */
  handle: string;
  name: string;
  country: string;
  kind: VideoChannel["kind"];
  /** Same meaning as {@link VideoChannel.needsFilter}: generalist accounts must clear a topic. */
  needsFilter: boolean;
  weight: 1 | 2 | 3;
  blurb: string;
}

/**
 * The site page a TikTok is closest to, found by the site's own lexical index (no embeddings, no
 * model): the retriever finds the page and `coverageOf` decides whether it is close enough. A card
 * carries it as "lo explicamos en …", so a 40-second clip leads to the page with the whole answer.
 */
export interface VideoRelatedPage {
  path: string;
  title: string;
  /** 0..1, how close (see related.ts). Kept to audit the threshold. */
  coverage: number;
  /**
   * When it was looked up. The title is the page's own and carries figures ("Peajes: auto $ 167
   * con TAG"), so a link older than a week is looked up again rather than repeating a stale price.
   */
  checkedAt?: string;
}

/** One published video, as it reaches the page. */
export interface VideoItem {
  /** Absent = YouTube (every document written before TikTok existed). */
  platform?: "youtube" | "tiktok";
  videoId: string;
  title: string;
  /** First paragraph of the feed's <media:description>, trimmed. Never rewritten. */
  description: string;
  url: string;
  embedUrl: string;
  thumbnail: string;
  /** ISO 8601, straight from the feed's <published>. */
  publishedAt: string;
  channelId: string;
  channelKey: string;
  channelName: string;
  channelHandle: string;
  channelCountry: string;
  /** YouTube's own <media:statistics views>. Null when the feed omits it. */
  views: number | null;
  /** Our topic slugs (see `topics.ts`). Can be empty: a video need not have a topic. */
  topics: string[];
  money: MoneyVerdict;
  matchedOn: string[];
  /** Our ranking number. Recency × channel weight × topical fit. Not a quality judgement. */
  score: number;
  /** TikTok only, and only when the index found a page close enough. */
  relatedPage?: VideoRelatedPage | null;
}

/**
 * Per-channel health AND identity, so the page can both credit its sources and say "esto no se
 * pudo leer" instead of pretending.
 *
 * The catalogue fields (`country`, `kind`, `handle`, `blurb`) are copied into the snapshot rather
 * than mirrored in the app: the backend owns the catalogue, and a second hand-maintained copy in
 * `app/utils/` is a parity test waiting to fail for no benefit — the app cannot render the channel
 * list without the snapshot anyway.
 */
export interface VideoChannelStatus {
  id: string;
  /** The channel's own <title> when the feed answered, else the catalogue's name. */
  name: string;
  handle: string;
  country: string;
  kind: VideoChannel["kind"];
  blurb: string;
  /** Absent = YouTube. */
  platform?: "youtube" | "tiktok";
  ok: boolean;
  /** Videos this channel contributed to the published list (post-filter), not feed size. */
  count: number;
  error?: string;
}

export interface VideosSnapshot {
  key: string;
  capturedAt: Date;
  videos: VideoItem[];
  channels: VideoChannelStatus[];
  /** Published count per topic slug, so the app can hide empty topics without scanning. */
  topicCounts: Record<string, number>;
  /**
   * The TikTok list, apart from `videos` on purpose: the YouTube guards (empty, thin), the hourly
   * tweet feed (`/feeds/videos.xml`) and every existing reader keep seeing exactly what they saw.
   * A run where TikTok did not answer carries the previous list forward (see `tiktok.ts`).
   */
  tiktok?: VideoItem[];
  tiktokChannels?: VideoChannelStatus[];
  /** Backend memory, never rendered: see `RelatedMemo` in tiktok.ts. */
  tiktokRelated?: Record<string, VideoRelatedPage | null>;
  counts: {
    videos: number;
    channelsOk: number;
    channelsDown: number;
    /** How many of the published videos are from Uruguayan channels. */
    uruguayan: number;
    tiktok?: number;
  };
}

/** The single document's key. One row, upserted. */
export const VIDEOS_KEY = "uy";
