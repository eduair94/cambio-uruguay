// One TikTok video with everything its page publishes that helps decide whether it is worth a page
// of the site: the post (classes/rentals/sources/tiktok/post.ts) plus reach, length, country, the
// searches TikTok suggests for it and its transcript tracks.
//
// Read from the public video page over plain HTTP (classes/rentals/sources/tiktok/page.ts); nothing
// here needs a session, a browser or the search endpoint (which robots.txt disallows).
import { postFromItemStruct, type TiktokPost } from "../rentals/sources/tiktok/post";
import { canonicalVideoUrl, isTiktokChallenge, itemStructFromVideoHtml, videoPageHeaders } from "../rentals/sources/tiktok/page";
import { subtitleTracks, type SubtitleTrack } from "./transcript";

export interface VideoStats {
  plays: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
}

export interface VideoDetail {
  post: TiktokPost;
  /** ISO date of publication. */
  publishedAt: string;
  durationSec: number | null;
  stats: VideoStats;
  /** ISO 3166 code TikTok attaches to the upload (`UY`), or null. */
  country: string | null;
  /** The searches TikTok suggests next to the video: what viewers look for after it. */
  suggestedSearches: string[];
  music: string | null;
  /** Signed, expires in hours. */
  playAddr: string | null;
  /**
   * The cookies the video page set (`tt_chain_token`…): the page's `playAddr` answers 403 without
   * them (measured 2026-12-09). Session-only, never stored. null when the detail did not come from
   * a page request (videoDetailFromItemStruct alone).
   */
  playCookie: string | null;
  subtitles: SubtitleTrack[];
}

const HTTPS = /^https:\/\/[^\s"'<>]+$/;
const text = (value: unknown, max: number): string => (typeof value === "string" ? value.slice(0, max).trim() : "");

/** TikTok writes some counters as strings (`collectCount: "90"`). */
function count(value: unknown): number | null {
  const n = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

export function videoDetailFromItemStruct(raw: unknown): VideoDetail | null {
  const post = postFromItemStruct(raw);
  if (!post) return null;
  const item = raw as {
    stats?: Record<string, unknown>;
    video?: { duration?: unknown; playAddr?: unknown };
    locationCreated?: unknown;
    suggestedWords?: unknown;
    music?: { title?: unknown; authorName?: unknown };
  };
  const stats = item.stats ?? {};
  const duration = count(item.video?.duration);
  const country = text(item.locationCreated, 4).toUpperCase();
  const playAddr = text(item.video?.playAddr, 4_096);
  const musicTitle = text(item.music?.title, 200);
  const musicAuthor = text(item.music?.authorName, 120);
  return {
    post,
    publishedAt: new Date(post.createTime * 1000).toISOString(),
    durationSec: duration && duration > 0 ? duration : null,
    stats: {
      plays: count(stats.playCount),
      likes: count(stats.diggCount),
      comments: count(stats.commentCount),
      shares: count(stats.shareCount),
      saves: count(stats.collectCount),
    },
    country: /^[A-Z]{2}$/.test(country) ? country : null,
    suggestedSearches: Array.isArray(item.suggestedWords)
      ? [...new Set(item.suggestedWords.map(word => text(word, 120)).filter(Boolean))].slice(0, 20)
      : [],
    music: musicTitle ? (musicAuthor ? `${musicTitle} · ${musicAuthor}` : musicTitle) : null,
    playAddr: HTTPS.test(playAddr) ? playAddr : null,
    playCookie: null,
    subtitles: subtitleTracks(item.video),
  };
}

/** The detail of a canonical video URL, or null (not a video URL, page without data, network). */
export async function readVideoDetail(url: string, fetchImpl: typeof fetch = fetch): Promise<VideoDetail | null> {
  const canonical = canonicalVideoUrl(url);
  if (!canonical) return null;
  try {
    for (const headers of videoPageHeaders()) {
      const response = await fetchImpl(canonical, { headers, redirect: "follow", signal: AbortSignal.timeout(30_000) });
      if (!response.ok) return null;
      const html = await response.text();
      if (isTiktokChallenge(html)) continue;
      const detail = videoDetailFromItemStruct(itemStructFromVideoHtml(html));
      if (!detail) return null;
      // Name=value pairs only: attributes (path, expiry) do not go back in a Cookie header. They are
      // the cookies of THIS response: the playAddr only downloads with the page's own cookies.
      const cookies = response.headers.getSetCookie().map(cookie => cookie.split(";")[0]!.trim()).filter(Boolean);
      return { ...detail, playCookie: cookies.length ? cookies.join("; ") : null };
    }
    return null;
  } catch {
    return null;
  }
}
