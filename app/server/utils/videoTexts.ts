// What the OMEN 15 (tiktok-mcp/src/texts.ts) asks for and posts: the words of each video, which only a
// home address can read, and the TikTok accounts its searches found. It proves itself with the same
// derived token as the TikTok readings (tiktokDemandIngest.ts). Pure, so the unit tests read the rules.

export const MAX_TEXTS_PER_POST = 20
export const MAX_ACCOUNTS_PER_POST = 200
/** More than two hours of speech. */
const MAX_TEXT = 200_000
const VIDEO_ID = { youtube: /^[\w-]{11}$/, tiktok: /^\d{15,25}$/ } as const
const HANDLE = /^[a-z0-9_.]{2,24}$/
const STATUSES = ['ok', 'none', 'failed'] as const

/**
 * YouTube cuts a home address off for hours after a few dozen captions: with five an hour it has not.
 * TikTok does not.
 */
export const PENDING_LIMITS = Object.freeze({ youtube: 5, tiktok: 40 })
/** A video that could not be read three times is left alone. */
export const MAX_TRIES = 3
const DAY = 86_400_000
/** A new video gets its automatic captions hours after it is published. */
const CAPTIONS_LATE_DAYS = 2

export interface VideoText {
  ref: string
  platform: 'youtube' | 'tiktok'
  videoId: string
  status: (typeof STATUSES)[number]
  language: string
  text: string
  durationSec: number | null
}
export interface FoundAccount {
  handle: string
  found: string
}

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''

function parseText(raw: unknown): VideoText | null {
  const row = (raw ?? {}) as Record<string, unknown>
  const platform = row.platform === 'youtube' || row.platform === 'tiktok' ? row.platform : null
  const videoId = text(row.videoId, 30)
  const status = STATUSES.find(value => value === row.status)
  if (!platform || !status || !VIDEO_ID[platform].test(videoId)) return null
  const body = status === 'ok' ? text(row.text, MAX_TEXT) : ''
  const seconds = Number(row.durationSec)
  return {
    ref: `${platform === 'tiktok' ? 'tt' : 'yt'}-${videoId}`,
    platform,
    videoId,
    status: status === 'ok' && !body ? 'failed' : status,
    language: text(row.language, 20),
    text: body,
    durationSec: Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : null,
  }
}

function parseAccount(raw: unknown): FoundAccount | null {
  const row = (raw ?? {}) as Record<string, unknown>
  const handle = text(row.handle, 40).replace(/^@/, '').toLowerCase()
  return HANDLE.test(handle) ? { handle, found: text(row.found, 120) } : null
}

/** The post, or why it is refused. A single bad row is dropped. */
export function parseVideoTexts(
  body: unknown
): { texts: VideoText[]; accounts: FoundAccount[] } | { error: string } {
  const { texts, accounts } = (body ?? {}) as Record<string, unknown>
  if (!Array.isArray(texts) && !Array.isArray(accounts)) return { error: 'texts or accounts' }
  const rows = Array.isArray(texts) ? texts : []
  const handles = Array.isArray(accounts) ? accounts : []
  if (rows.length > MAX_TEXTS_PER_POST || handles.length > MAX_ACCOUNTS_PER_POST)
    return { error: 'too many rows' }
  return {
    texts: rows.map(parseText).filter(row => row !== null),
    accounts: handles.map(parseAccount).filter(row => row !== null),
  }
}

export interface WaitingVideo {
  ref: string
  publishedAt: string
  uruguayan: boolean
}
export interface KnownText {
  ref: string
  status: VideoText['status']
  tries: number
  readAt: Date
}

/** The videos whose words are still missing: Uruguayan first, newest first. */
export function pendingVideos<T extends WaitingVideo>(
  videos: readonly T[],
  known: readonly KnownText[],
  limit: number,
  now: Date
): T[] {
  const byRef = new Map(known.map(row => [row.ref, row]))
  return videos
    .filter(({ ref, publishedAt }) => {
      const read = byRef.get(ref)
      if (!read) return true
      if (read.status === 'ok' || read.tries >= MAX_TRIES) return false
      const waited = now.getTime() - read.readAt.getTime() > DAY / 2
      const age = now.getTime() - Date.parse(publishedAt)
      return waited && (read.status === 'failed' || age < CAPTIONS_LATE_DAYS * DAY)
    })
    .sort(
      (a, b) =>
        Number(b.uruguayan) - Number(a.uruguayan) || b.publishedAt.localeCompare(a.publishedAt)
    )
    .slice(0, limit)
}
