// Tipos de `worker.js` (JavaScript plano para subirlo sin build), para los tests del backend.

export interface FeedEntry {
  body: string
  contentType: string
  robots: string
  fetchedAt: number
  refreshAt: number
}

export interface FeedStorage {
  get(key: string): Promise<any>
  put(key: string, value: unknown): Promise<void>
  getAlarm(): Promise<number | null>
  setAlarm(at: number): Promise<void>
}

export interface FeedStoreState {
  storage: FeedStorage
  waitUntil(p: Promise<unknown>): void
}

export declare const ORIGIN: string
export declare const FEEDS: string[]
export declare const MIN_REFRESH_S: number
export declare const MAX_REFRESH_S: number
export declare const RETRY_S: number
export declare const FIRST_FILL_TIMEOUT_MS: number
export declare const REFRESH_TIMEOUT_MS: number
export declare const USER_AGENT: string
export declare const BYPASS_HEADER: string

export declare function isValidFeed(status: number, contentType: string, body: unknown): boolean
export declare function refreshDelaySeconds(cacheControl: string | null): number
export declare function fetchFeed(
  path: string,
  timeoutMs: number,
  now?: () => number
): Promise<FeedEntry>

export declare class FeedStore {
  constructor(ctx: FeedStoreState, env: unknown, now?: () => number)
  inflight: Promise<FeedEntry | null> | null
  fetch(request: Request): Promise<Response>
  alarm(): Promise<void>
  refresh(path: string, timeoutMs: number): Promise<FeedEntry | null>
}

declare const worker: {
  fetch(request: Request, env: { FEEDS?: any }): Promise<Response>
}
export default worker
