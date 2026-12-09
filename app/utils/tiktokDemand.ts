// The private TikTok demand queue of /estadisticas-de-busqueda (backend job
// `currency-tiktok-demand`, docs/app/TIKTOK_DEMAND.md). Shapes mirror classes/tiktokdemand/types.ts.

export type TranscriptStatus = 'ok' | 'none' | 'expired' | 'unread'

export interface TiktokDemandVideo {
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
  transcript: { language: string; source: string; text: string } | null
  transcriptStatus: TranscriptStatus
  readAt: Date
  firstSeenAt: Date
  analysis?: unknown
}

export interface TiktokDemandMeta {
  key: string
  lastRunAt: Date | null
  host: string
  channels: { handle: string; videos: number; failure: string | null }[]
  received: number
}

export type DemandVerdict = 'nueva' | 'integrar' | 'cubierto'

export interface TiktokDemandItem {
  label: string
  query: string
  verdict: DemandVerdict
  coverage: number
  bestPath: string | null
  score: number
  plays: number
  saves: number
  channels: string[]
  videos: {
    url: string
    handle: string
    caption: string
    plays: number | null
    saves: number | null
    publishedAt: string
  }[]
  questions: string[]
  searches: string[]
  claims: { text: string; url: string; second: number | null }[]
}

export interface TiktokDemandQueue {
  key: string
  asOf: string
  windowDays: number
  videos: number
  analyzed: number
  relevant: number
  collectorLastRunAt: string | Date | null
  items: TiktokDemandItem[]
}

export const VERDICT_LABEL: Record<DemandVerdict, string> = {
  nueva: 'Página nueva',
  integrar: 'Integrar',
  cubierto: 'Cubierto',
}

export const VERDICT_COLOR: Record<DemandVerdict, string> = {
  nueva: 'success',
  integrar: 'warning',
  cubierto: 'default',
}

/** `[1:05]` for a claim's second, or '' when the transcript did not place it. */
export function claimStamp(second: number | null): string {
  if (second === null || !Number.isFinite(second) || second < 0) return ''
  const s = Math.floor(second)
  return `[${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}]`
}
