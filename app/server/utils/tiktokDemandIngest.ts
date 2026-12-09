// What the OMEN 15's TikTok collector (tiktok-mcp/src/collect.ts) may post to
// /api/tiktok-demand/ingest, and the token it proves itself with.
//
// The token is DERIVED from the app's admin token (the precedent is the proof-of-work key in
// proofOfWork.ts): no new variable on the server, and the box that holds it can only post TikTok
// readings, never call an admin route. Rotating NUXT_API_ADMIN_TOKEN rotates it too.
import { createHmac, timingSafeEqual } from 'node:crypto'

export const INGEST_TOKEN_LABEL = 'cambio-uruguay/tiktok-demand-ingest/v1'
export const MAX_VIDEOS_PER_POST = 100
const MAX_TRANSCRIPT = 30_000
const ID = /^\d{15,25}$/
const HANDLE = /^[\w.-]{1,80}$/
const STATUSES = new Set(['ok', 'none', 'expired', 'unread'])

export function ingestToken(adminToken: string): string | null {
  return adminToken
    ? createHmac('sha256', adminToken).update(INGEST_TOKEN_LABEL).digest('hex')
    : null
}

export function ingestTokenMatches(adminToken: string, sent: unknown): boolean {
  const expected = ingestToken(adminToken)
  if (!expected || typeof sent !== 'string' || sent.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(sent), Buffer.from(expected))
}

export interface IngestVideo {
  videoId: string
  url: string
  handle: string
  caption: string
  createTime: number
  durationSec: number | null
  plays: number | null
  likes: number | null
  comments: number | null
  shares: number | null
  saves: number | null
  country: string | null
  suggestedSearches: string[]
  hashtags: string[]
  /** Absent = this post is a stats refresh: keep what is stored. */
  transcript?: { language: string; source: string; text: string } | null
  transcriptStatus?: 'ok' | 'none' | 'expired' | 'unread'
}

export interface IngestPayload {
  host: string
  channels: { handle: string; videos: number; failure: string | null }[]
  videos: IngestVideo[]
}

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''
const count = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : null
const strings = (value: unknown, max: number, len: number): string[] =>
  Array.isArray(value)
    ? value
        .map(v => text(v, len))
        .filter(Boolean)
        .slice(0, max)
    : []

function parseVideo(raw: unknown): IngestVideo | null {
  const v = (raw ?? {}) as Record<string, unknown>
  const videoId = text(v.id, 30)
  const handle = text(v.handle, 80).replace(/^@/, '')
  const createTime = count(v.createTime)
  if (!ID.test(videoId) || !HANDLE.test(handle) || !createTime) return null
  const video: IngestVideo = {
    videoId,
    // Rebuilt, never taken from the body: the stored link always points at tiktok.com.
    url: `https://www.tiktok.com/@${handle}/video/${videoId}`,
    handle,
    caption: text(v.caption, 2_200),
    createTime,
    durationSec: count(v.durationSec),
    plays: count(v.plays),
    likes: count(v.likes),
    comments: count(v.comments),
    shares: count(v.shares),
    saves: count(v.saves),
    country: /^[A-Z]{2}$/.test(text(v.country, 2)) ? text(v.country, 2) : null,
    suggestedSearches: strings(v.suggestedSearches, 20, 120),
    hashtags: strings(v.hashtags, 30, 80),
  }
  if ('transcript' in v) {
    const t = v.transcript as Record<string, unknown> | null
    const body = t ? text(t.text, MAX_TRANSCRIPT) : ''
    video.transcript = body
      ? { language: text(t!.language, 20), source: text(t!.source, 20), text: body }
      : null
    const status = text(v.transcriptStatus, 10)
    video.transcriptStatus = (
      STATUSES.has(status) ? status : body ? 'ok' : 'unread'
    ) as IngestVideo['transcriptStatus']
  }
  return video
}

/** The post, or a reason it is refused. Invalid single videos are dropped, not fatal. */
export function parseIngest(body: unknown): { payload: IngestPayload } | { error: string } {
  const b = (body ?? {}) as Record<string, unknown>
  if (!Array.isArray(b.videos)) return { error: 'videos must be an array' }
  if (b.videos.length > MAX_VIDEOS_PER_POST) {
    return { error: `at most ${MAX_VIDEOS_PER_POST} videos per post` }
  }
  const channels = (Array.isArray(b.channels) ? b.channels : [])
    .slice(0, 60)
    .map(raw => {
      const c = (raw ?? {}) as Record<string, unknown>
      const handle = text(c.handle, 80).replace(/^@/, '')
      return HANDLE.test(handle)
        ? { handle, videos: count(c.videos) ?? 0, failure: text(c.failure, 200) || null }
        : null
    })
    .filter((c): c is IngestPayload['channels'][number] => c !== null)
  const videos = b.videos.map(parseVideo).filter((v): v is IngestVideo => v !== null)
  return { payload: { host: text(b.host, 60), channels, videos } }
}

/**
 * The upsert of one posted video. A post that carries `transcript` (a first reading, or a video
 * whose page or audio could not be read before) also drops the stored `analysis`, so the backend
 * job reads the new text next run; a stats refresh leaves both alone.
 */
export function videoUpdate(video: IngestVideo, now: Date) {
  return {
    $set: { ...video, readAt: now },
    $setOnInsert: { firstSeenAt: now },
    ...('transcript' in video ? { $unset: { analysis: 1 as const } } : {}),
  }
}
