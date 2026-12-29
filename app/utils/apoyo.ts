// app/utils/apoyo.ts
//
// The notice for readers whose browser blocks the ads (components/ApoyoDialog.vue): when it may show,
// how a blocker is told apart from a slow connection, and the names of what is counted.
// docs/app/APOYO_BLOQUEADOR.md. PURE (no Vue, no Nuxt), shared with the server.
//
// Names here never say "ad block": the public filter lists hide and block files, classes and
// addresses that do, and the notice would never reach the only people it is for.

export type ApoyoArm = 'a' | 'b'
/** Where the reader of the offer page came from, when it was this notice. */
export type ApoyoOrigin = 'bloqueador'

export const apoyoArm = (raw: unknown): ApoyoArm | null => (raw === 'a' || raw === 'b' ? raw : null)
export const apoyoOrigin = (raw: unknown): ApoyoOrigin | null => (raw === 'bloqueador' ? raw : null)

/**
 * What is counted, once per browser and day (server/api/apoyo/paso.post.ts), in the order it happens:
 * looked at, blocker found, notice shown, «permitir», ads seen again after it, «apoyar», closed,
 * offer page seen, card form on screen, form that did not load.
 */
export const APOYO_STEPS = [
  'revisado',
  'bloquea',
  'visto',
  'permitir',
  'permitido',
  'apoyar',
  'cerrar',
  'oferta',
  'tarjeta',
  'tarjeta-falla',
] as const
export type ApoyoStep = (typeof APOYO_STEPS)[number]
export const isApoyoStep = (raw: unknown): raw is ApoyoStep =>
  APOYO_STEPS.includes(raw as ApoyoStep)

/** When the notice was last closed or used (localStorage). It stays away this long after. */
export const APOYO_CLOSED_KEY = 'cu_apoyo_cerrado'
export const APOYO_QUIET_DAYS = 30
/** The reader said they would allow the ads: the next load says whether they did (localStorage). */
export const APOYO_ALLOW_KEY = 'cu_apoyo_permitir'
/** Steps already counted today in this browser: `{"visto":"2026-12-30"}` (localStorage). */
export const APOYO_COUNTED_KEY = 'cu_apoyo_pasos'
/** The offer page keeps where the reader came from while they sign in or pay (sessionStorage). */
export const APOYO_ORIGIN_KEY = 'cu_apoyo_origen'
/** From this many pages with ads: whoever lands once from a search is left alone. */
export const APOYO_MIN_PAGES = 2

/** Whether the notice may open now, given what this browser remembers. */
export function apoyoMayShow(s: { pages: number; closedAt: number | null; now: number }): boolean {
  if (!(s.pages >= APOYO_MIN_PAGES)) return false
  if (s.closedAt === null || !Number.isFinite(s.closedAt)) return true
  // A date in the future (a clock that was wrong) counts as just closed, never as forever.
  return Math.abs(s.now - s.closedAt) >= APOYO_QUIET_DAYS * 86_400_000
}

/**
 * Globals only the real ad script creates. A blocker that answers with its own empty script sets
 * `adsbygoogle.loaded` and nothing else, so "it loaded" alone proves nothing.
 */
const REAL_SCRIPT_MARKS = [
  'google_ad_modifications',
  'google_reactive_ads_global_state',
  'google_unique_id',
] as const

export interface AdScriptSignals {
  /** The page as the ad script left it. */
  scope: Record<string, unknown>
  /** The browser could request the ad script; null when it was not asked. */
  reachable: boolean | null
  /** The site itself answered at that same moment: without it a failure is just the connection. */
  siteReachable: boolean
}

/** `true` a blocker, `false` ads run, `null` not enough to say (and then nothing is shown). */
export function blockerVerdict(s: AdScriptSignals): boolean | null {
  if (REAL_SCRIPT_MARKS.some(name => name in s.scope)) return false
  const queue = s.scope.adsbygoogle as { loaded?: unknown } | undefined
  if (queue?.loaded === true) return true
  if (s.reachable === false && s.siteReachable) return true
  return null
}

/** The steps counted today, plus this one; null when it already was. */
export function countOnce(raw: string | null, step: ApoyoStep, day: string): string | null {
  let seen: Record<string, unknown> = {}
  try {
    const value = JSON.parse(raw || '{}')
    if (value && typeof value === 'object' && !Array.isArray(value)) seen = value
  } catch {
    // Unreadable: start over.
  }
  if (seen[step] === day) return null
  const today = Object.fromEntries(Object.entries(seen).filter(([, d]) => d === day))
  return JSON.stringify({ ...today, [step]: day })
}

/** The day in Uruguay (UTC−3), `2026-12-30`. */
export const apoyoDay = (now: number): string =>
  new Date(now - 3 * 3_600_000).toISOString().slice(0, 10)
