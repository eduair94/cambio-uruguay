// The TikTok half of /videos-de-economia-uruguay: the accounts of `tiktokChannels.ts`, read through
// the creator embed (`classes/tiktok/creator.ts`, plain HTTP, no key — the same reader the rentals
// directory and the rental-reaction job use).
//
// Three things the YouTube half does not have to do, each for a reason measured on the embed:
//   - the COVER is signed and expires in hours, so a card that links to it is a broken image by
//     tomorrow. Each cover is copied ONCE to the site's photo bucket (`tt/<id>/<sha>.jpg`, served by
//     fotos.cambio-uruguay.com) and carried forward from the previous snapshot after that.
//   - the embed shows only the latest ~10 videos per account, so the list is a WINDOW like the
//     YouTube feed; a run where no account answered keeps the previous list instead of publishing
//     an empty section.
//   - a 40-second clip rarely answers anything whole. Each video looks for the site page closest to
//     its title (`relate`, the site's own lexical index) and the card links to it.
import crypto from "crypto";
import { classifyMoney } from "../trends/classify";
import { imageKind } from "../fbphotos/photos";
import { PUBLIC_PHOTOS_BASE, type B2Bucket } from "../media/b2";
import type { ChannelRead, ChannelVideo } from "../tiktok/creator";
import { titleFromCaption } from "../tiktok/creator";
import { classifyTopics } from "./topics";
import { scoreVideo } from "./refresh";
import { withoutEmphasis } from "./sources";
import type { TiktokChannel, VideoChannelStatus, VideoItem, VideoRelatedPage } from "./types";

/**
 * Sixty days, not the YouTube page's 120: these accounts post news-shaped clips ("cambiaron las
 * tarifas de los peajes") that go stale in weeks, and the embed rarely reaches further anyway.
 */
export const TIKTOK_MAX_AGE_DAYS = 60;
/** Per account. A daily news account would otherwise be the whole section. */
export const TIKTOK_MAX_PER_CHANNEL = 6;
export const TIKTOK_MAX_VIDEOS = 60;
/** A related page older than this is looked up again (its title carries the page's figures). */
export const RELATED_RECHECK_DAYS = 7;
/** The description shown under the title: the caption without hashtags, at most this long. */
const DESCRIPTION_MAX = 280;
const COVER_MAX_BYTES = 2 * 1024 * 1024;
const COVER_MIN_BYTES = 2_048;

/** Only TikTok's own image CDN: the job never downloads a URL a page could point anywhere. */
export function isTiktokCdn(uri: string): boolean {
  try {
    const url = new URL(uri);
    return url.protocol === "https:" && /(^|\.)tiktokcdn(-[a-z]{2,3})?\.com$/.test(url.hostname);
  } catch {
    return false;
  }
}

/** The caption as the card shows it: hashtags and the closing "comentá X" call to action out. */
export function captionDescription(caption: string, title: string): string {
  let text = withoutEmphasis(String(caption || ""))
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const bare = title.replace(/…$/, "");
  if (bare && text.startsWith(bare)) {
    text = text.slice(bare.length).trim();
    // The title was cut there, so what follows is the rest of a sentence and says so.
    if (text && bare !== title) text = `…${text}`;
  }
  if (text.length > DESCRIPTION_MAX) text = `${text.slice(0, DESCRIPTION_MAX - 1).trimEnd()}…`;
  return text;
}

export interface TiktokDeps {
  read(handle: string): Promise<ChannelRead>;
  /** Copies a signed cover to the bucket and returns its public URL; null when it could not. */
  mirrorCover(videoId: string, cover: string): Promise<string | null>;
  /** The closest site page for a title, or null. Called only for videos not related before. */
  relate(title: string): Promise<VideoRelatedPage | null | undefined>;
}

export interface TiktokResult {
  videos: VideoItem[];
  channels: VideoChannelStatus[];
  /** True when no account answered and `videos` is the previous list carried forward. */
  carried: boolean;
  /** To store next to the list: see {@link RelatedMemo}. */
  memo: RelatedMemo;
}

interface ChannelResult {
  channel: TiktokChannel;
  read: ChannelRead;
}

/**
 * A reply video's caption opens with "Respuesta a @usuario." — TikTok's own label, not a title.
 * Measured on @tarjetasenuruguay: without this, the card read "Respuesta a @Julián Rivas."
 */
export function withoutReplyLabel(caption: string): string {
  // A second word belongs to the label only when a period closes it ("@Julián Rivas."); otherwise
  // it is the caption starting ("@user Te explico…").
  return String(caption || "").replace(/^\s*respuesta a @[^\s.]+(?:(?:\s+[^\s.@]+)?\.)?\s*/iu, "");
}

function itemFor(channel: TiktokChannel, nickname: string, video: ChannelVideo, now: number): VideoItem | null {
  const caption = withoutReplyLabel(video.caption);
  const title = titleFromCaption(caption);
  if (!title) return null;
  const description = captionDescription(caption, title);
  const topics = classifyTopics(title, description);
  const verdict = classifyMoney(title, description);
  const item: VideoItem = {
    platform: "tiktok",
    videoId: video.id,
    title,
    description,
    url: video.url,
    embedUrl: `https://www.tiktok.com/player/v1/${video.id}`,
    thumbnail: "",
    publishedAt: new Date(video.createTime * 1000).toISOString(),
    channelId: channel.handle,
    channelKey: channel.id,
    channelName: nickname || channel.name,
    channelHandle: `@${channel.handle}`,
    channelCountry: channel.country,
    views: video.plays,
    topics,
    money: verdict.money,
    matchedOn: verdict.matchedOn,
    score: 0,
  };
  item.score = scoreVideo(item, channel.weight, now);
  return item;
}

/**
 * What each video id was related to, so an hour with no new video never loads the index — rejected
 * videos included, which is why this lives in the snapshot and not only on the published rows.
 * `null` = looked and found nothing. Pruned to the ids the embed still shows.
 */
export type RelatedMemo = Record<string, VideoRelatedPage | null>;

export async function buildTiktokList(
  channels: readonly TiktokChannel[],
  previous: readonly VideoItem[],
  memo: Readonly<RelatedMemo>,
  deps: TiktokDeps,
  now: Date = new Date(),
): Promise<TiktokResult> {
  const results: ChannelResult[] = [];
  // One after another: a dozen accounts finish in seconds, and the embed is the same endpoint the
  // rentals directory reads every night — no reason to hit it in parallel.
  for (const channel of channels) results.push({ channel, read: await deps.read(channel.handle) });

  const statusesFor = (perChannel: ReadonlyMap<string, number>): VideoChannelStatus[] =>
    results.map(({ channel, read }) => ({
      id: channel.id,
      name: read.nickname || channel.name,
      handle: `@${channel.handle}`,
      country: channel.country,
      kind: channel.kind,
      blurb: channel.blurb,
      platform: "tiktok" as const,
      ok: !read.failure,
      count: perChannel.get(channel.id) ?? 0,
      ...(read.failure ? { error: read.failure } : {}),
    }));

  if (results.length && results.every(({ read }) => read.failure)) {
    const carried = new Map<string, number>();
    for (const item of previous) carried.set(item.channelKey, (carried.get(item.channelKey) ?? 0) + 1);
    return { videos: [...previous], channels: statusesFor(carried), carried: true, memo: { ...memo } };
  }

  const cutoff = now.getTime() - TIKTOK_MAX_AGE_DAYS * 86_400_000;
  const nextMemo: RelatedMemo = {};
  const candidates: VideoItem[] = [];
  const covers = new Map<string, string>();
  const seen = new Set<string>();
  for (const { channel, read } of results) {
    for (const video of read.videos) {
      if (seen.has(video.id) || video.createTime * 1000 < cutoff) continue;
      seen.add(video.id);
      const item = itemFor(channel, read.nickname, video, now.getTime());
      if (!item) continue;
      let related: VideoRelatedPage | null | undefined = Object.prototype.hasOwnProperty.call(memo, video.id) ? memo[video.id] : undefined;
      const stale = !!related && now.getTime() - Date.parse(related.checkedAt ?? "") > RELATED_RECHECK_DAYS * 86_400_000;
      if (related === undefined || stale) {
        const fresh = await deps.relate(item.title);
        // An index that did not load keeps what was known, stale or not.
        if (fresh !== undefined) related = fresh ? { ...fresh, checkedAt: now.toISOString() } : null;
      }
      if (related !== undefined) {
        nextMemo[video.id] = related;
        item.relatedPage = related;
      }
      // A generalist account (a news page) posts football and festivals next to the tolls: it needs
      // a topic — or a page of this site about the same thing, which is a topic by definition.
      if (channel.needsFilter && item.topics.length === 0 && !related) continue;
      if (video.cover) covers.set(video.id, video.cover);
      candidates.push(item);
    }
  }
  candidates.sort((a, b) => b.score - a.score || Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  const perChannel = new Map<string, number>();
  const videos: VideoItem[] = [];
  for (const item of candidates) {
    const used = perChannel.get(item.channelKey) ?? 0;
    if (used >= TIKTOK_MAX_PER_CHANNEL) continue;
    perChannel.set(item.channelKey, used + 1);
    videos.push(item);
    if (videos.length >= TIKTOK_MAX_VIDEOS) break;
  }

  // A cover is copied once; after that the previous snapshot's URL is reused.
  const before = new Map(previous.map(item => [item.videoId, item]));
  for (const item of videos) {
    const old = before.get(item.videoId)?.thumbnail;
    const cover = covers.get(item.videoId);
    item.thumbnail = old || (cover && isTiktokCdn(cover) ? ((await deps.mirrorCover(item.videoId, cover)) ?? "") : "");
  }
  return { videos, channels: statusesFor(perChannel), carried: false, memo: nextMemo };
}

/** The bucket side of {@link TiktokDeps.mirrorCover}: one GET from TikTok's CDN, one PUT to B2. */
export async function mirrorCoverTo(
  bucket: Pick<B2Bucket, "put">,
  videoId: string,
  cover: string,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  if (!/^\d{15,25}$/.test(videoId) || !isTiktokCdn(cover)) return null;
  try {
    const response = await fetcher(cover, { redirect: "error", signal: AbortSignal.timeout(20_000) });
    if (!response.ok) return null;
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < COVER_MIN_BYTES || bytes.length > COVER_MAX_BYTES) return null;
    const kind = imageKind(bytes);
    if (!kind) return null;
    const name = `tt/${videoId}/${crypto.createHash("sha1").update(bytes).digest("hex").slice(0, 16)}.${kind.ext}`;
    await bucket.put(name, bytes, kind.type);
    return `${PUBLIC_PHOTOS_BASE}${name}`;
  } catch {
    return null;
  }
}
