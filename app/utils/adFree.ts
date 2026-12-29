// app/utils/adFree.ts
//
// The pure core of the ad-free donation (/cuenta/sin-publicidad): the amounts the owner decided,
// how approved donations add up to a period, and how a page load decides whether this viewer gets
// ads. Shared by the server (server/utils/adFreeStore.ts) and the client (plugins/ad-free.client.ts).
// Decided 2026-11-23: one donation = twelve months, no renewal; suggested amounts plus a free amount
// above a minimum; Mercado Pago in pesos and PayPal in dollars. Since 2026-12-11 a plan can also be
// paid every month (a subscription): each monthly charge is a donation of one month for its plan.

export type AdFreeProvider = 'mercadopago' | 'paypal'
export type AdFreeCurrency = 'UYU' | 'USD'
export type DonationStatus =
  'pending' | 'approved' | 'rejected' | 'cancelled' | 'refunded' | 'charged_back'

export const AD_FREE_MONTHS = 12

/** `once`: one payment for AD_FREE_MONTHS; `month`: a subscription charged every month. */
export type AdFreePeriod = 'once' | 'month'

export interface AdFreeAmounts {
  currency: AdFreeCurrency
  suggested: number[]
  min: number
  max: number
  decimals: 0 | 2
}

/**
 * Decided 2026-12-09: what the approved donations of the last AD_FREE_MONTHS add up to, per
 * currency, decides the plan. Pesos and dollars are never converted into each other: a threshold
 * is met in one currency or the other. Lector is any donation (the minimum); Completo opens the
 * contact desks; Empresa (the owner's threshold) adds the API's business plan.
 */
export type AdFreePlan = 'lector' | 'completo' | 'empresa'

export const AD_FREE_PLAN_MIN: Readonly<
  Record<AdFreePlan, Readonly<Record<AdFreeCurrency, number>>>
> = Object.freeze({
  lector: Object.freeze({ UYU: 199, USD: 5 }),
  completo: Object.freeze({ UYU: 590, USD: 15 }),
  empresa: Object.freeze({ UYU: 2000, USD: 50 }),
})

/** Cheapest first. */
export const AD_FREE_PLAN_ORDER: readonly AdFreePlan[] = ['lector', 'completo', 'empresa']

/**
 * The monthly price of each plan, decided by the owner on 2026-12-11. Twelve of them cost two to
 * three times the one-off payment on purpose: paying once stays the cheap option, paying monthly
 * lowers the first step. Only these amounts: a subscription is a fixed plan, never a free amount.
 */
export const AD_FREE_MONTHLY_PRICE: Readonly<
  Record<AdFreePlan, Readonly<Record<AdFreeCurrency, number>>>
> = Object.freeze({
  lector: Object.freeze({ UYU: 49, USD: 2 }),
  completo: Object.freeze({ UYU: 99, USD: 4 }),
  empresa: Object.freeze({ UYU: 299, USD: 9 }),
})

/**
 * Days a monthly period lasts past its month: a charge that fails is retried by the provider over
 * a few days, and the reader must not see ads while it is. Added once, at the end of the chain.
 */
export const AD_FREE_MONTHLY_GRACE_DAYS = 5

/** The plan a monthly amount pays for, or null if it is not one of the monthly prices. */
export function monthlyPlanForAmount(amount: number, currency: AdFreeCurrency): AdFreePlan | null {
  const cents = Math.round(amount * 100)
  return (
    AD_FREE_PLAN_ORDER.find(p => Math.round(AD_FREE_MONTHLY_PRICE[p][currency] * 100) === cents) ??
    null
  )
}

/**
 * «Socio fundador», the launch offer of the monthly donation (owner, 2026-12-11): the first
 * AD_FREE_FOUNDER.spots people who start paying monthly get the Lector plan at this price, kept for
 * as long as their subscription stays alive (a new subscription after a cancellation pays the
 * normal price). Both limits are REAL and the server enforces them: a spot is taken by the first
 * approved charge of a founder subscription (server/utils/adFreeFounders.ts), and after `endsAt`
 * or with no spots left the checkout refuses the price. Never a counter that resets or a deadline
 * that moves: that is misleading advertising (Ley 17.250), not urgency.
 */
export const AD_FREE_FOUNDER = Object.freeze({
  plan: 'lector' as AdFreePlan,
  price: Object.freeze({ UYU: 29, USD: 1.5 }) as Readonly<Record<AdFreeCurrency, number>>,
  spots: 100,
  /** 31/1/2027 at 24:00 in Uruguay (UTC−3). */
  endsAt: '2027-02-01T03:00:00.000Z',
})

/**
 * The same launch offer paid once (2026-12-29): the Lector price gives twice the time. It shares the
 * spots and the close of AD_FREE_FOUNDER, and the server enforces them the same way. The amount is
 * the normal one, so what the payment adds up to for the other plans does not change.
 */
export const AD_FREE_FOUNDER_ONCE = Object.freeze({
  plan: 'lector' as AdFreePlan,
  price: AD_FREE_PLAN_MIN.lector,
  months: 24,
})

/**
 * Whether a one-off amount gets the founder's time: the whole Lector range, so a free amount above
 * its price never gives less time than the price itself. The dearer plans are another product.
 */
export function isFounderOnceAmount(amount: number, currency: AdFreeCurrency): boolean {
  return planForAmount(amount, currency) === AD_FREE_FOUNDER_ONCE.plan
}

/** The months one approved payment of an order gives. */
export function orderMonths(order: { period?: AdFreePeriod | null; founder?: boolean }): number {
  if (order.period === 'month') return 1
  return order.founder ? AD_FREE_FOUNDER_ONCE.months : AD_FREE_MONTHS
}

export interface FounderOfferState {
  /** The offer takes new founders: before `endsAt` and with spots left. */
  open: boolean
  spots: number
  taken: number
  left: number
  endsAt: string
  /** Whole days until the close, counting today: 1 on the last day; 0 once closed. */
  daysLeft: number
}

/** The offer as of `now`, given how many spots are taken. Pure: the page and the server agree. */
export function founderOfferState(now: number, taken: number): FounderOfferState {
  const ends = Date.parse(AD_FREE_FOUNDER.endsAt)
  const safeTaken = Math.max(0, Math.floor(Number.isFinite(taken) ? taken : 0))
  const left = Math.max(0, AD_FREE_FOUNDER.spots - safeTaken)
  const daysLeft = now < ends ? Math.ceil((ends - now) / 86_400_000) : 0
  return {
    open: now < ends && left > 0,
    spots: AD_FREE_FOUNDER.spots,
    taken: safeTaken,
    left,
    endsAt: AD_FREE_FOUNDER.endsAt,
    daysLeft,
  }
}

/** Whether an amount is the founder price in that currency. */
export function isFounderAmount(amount: number, currency: AdFreeCurrency): boolean {
  return Math.round(amount * 100) === Math.round(AD_FREE_FOUNDER.price[currency] * 100)
}

// The suggested amounts ARE the plans' prices, cheapest first, and the minimum is the Lector plan's
// (2026-12-09, docs/superpowers/specs/2026-12-09-aporte-conversion-design.md).
const planPrices = (c: AdFreeCurrency) => AD_FREE_PLAN_ORDER.map(p => AD_FREE_PLAN_MIN[p][c])
export const AD_FREE_AMOUNTS: Record<AdFreeProvider, AdFreeAmounts> = {
  mercadopago: {
    currency: 'UYU',
    suggested: planPrices('UYU'),
    min: AD_FREE_PLAN_MIN.lector.UYU,
    max: 20000,
    decimals: 0,
  },
  paypal: {
    currency: 'USD',
    suggested: planPrices('USD'),
    min: AD_FREE_PLAN_MIN.lector.USD,
    max: 500,
    decimals: 2,
  },
}

/** `$ 1.200`, `US$ 10`, `US$ 4,50`: the way the site writes money. */
export function formatAdFreeAmount(amount: number, currency: AdFreeCurrency): string {
  const cents = Math.round(amount * 100)
  const whole = Math.trunc(cents / 100)
  const rest = Math.abs(cents % 100)
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const decimals = rest ? `,${String(rest).padStart(2, '0')}` : ''
  return `${currency === 'USD' ? 'US$' : '$'}\u00A0${grouped}${decimals}`
}

export function validateAmount(
  provider: AdFreeProvider,
  raw: unknown
): { ok: true; amount: number } | { ok: false; error: string } {
  const limits = AD_FREE_AMOUNTS[provider]
  let amount: number
  if (typeof raw === 'number') amount = raw
  else if (typeof raw === 'string' && /^\d+(?:\.\d{1,2})?$/.test(raw.trim())) amount = Number(raw)
  else return { ok: false, error: 'Ingresá un monto.' }
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'Ingresá un monto.' }

  const scaled = amount * 10 ** limits.decimals
  if (Math.abs(scaled - Math.round(scaled)) > 1e-9) {
    return {
      ok: false,
      error: limits.decimals
        ? 'Usá hasta dos decimales.'
        : 'Ingresá un monto en pesos, sin centésimos.',
    }
  }
  if (amount < limits.min) {
    return {
      ok: false,
      error: `El aporte mínimo es ${formatAdFreeAmount(limits.min, limits.currency)}.`,
    }
  }
  if (amount > limits.max) {
    return {
      ok: false,
      error: `El aporte máximo es ${formatAdFreeAmount(limits.max, limits.currency)}.`,
    }
  }
  return { ok: true, amount }
}

/** Calendar months in UTC; a day the target month does not have becomes its last day. */
export function addMonths(date: Date, months: number): Date {
  const y = date.getUTCFullYear()
  const m = date.getUTCMonth() + months
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
  const out = new Date(date.getTime())
  out.setUTCDate(1)
  out.setUTCFullYear(y, m, Math.min(date.getUTCDate(), lastDay))
  return out
}

/** What a donation adds to the chain: AD_FREE_MONTHS for a one-off payment, one for a monthly one. */
export interface ChainDonation {
  approvedAt: Date
  /** 1 for a monthly charge, 24 for a one-off founder; anything else (or nothing) is twelve. */
  months?: number | null
}

/** The stored months of a donation, read strictly: an unknown value never gives extra time. */
export const monthsOf = (d: { months?: number | null }): number =>
  d.months === 1 || d.months === AD_FREE_FOUNDER_ONCE.months ? d.months : AD_FREE_MONTHS

const addDays = (date: Date, days: number) => new Date(date.getTime() + days * 86_400_000)

/**
 * The end of the ad-free period the approved donations add up to: each one starts when it was
 * approved or when the previous one ends, whichever is later, and adds its months. When the chain
 * ends on a monthly charge it lasts AD_FREE_MONTHLY_GRACE_DAYS more, for the next charge's retries.
 */
export function computeAdFreeUntil(approved: ChainDonation[]): Date | null {
  const sorted = approved
    .map(d => ({ at: new Date(d.approvedAt), months: monthsOf(d) }))
    .filter(d => !Number.isNaN(d.at.getTime()))
    .sort((a, b) => a.at.getTime() - b.at.getTime())
  let until: Date | null = null
  let lastMonths = AD_FREE_MONTHS
  for (const d of sorted) {
    const start: Date = until && until > d.at ? until : d.at
    until = addMonths(start, d.months)
    lastMonths = d.months
  }
  return until && lastMonths === 1 ? addDays(until, AD_FREE_MONTHLY_GRACE_DAYS) : until
}

export function isAdFreeActive(until: Date | string | null | undefined, now = new Date()): boolean {
  if (!until) return false
  const end = new Date(until)
  return !Number.isNaN(end.getTime()) && end.getTime() > now.getTime()
}

// ── Plans: the same donation, by how much it adds up to ──────────────────────────────────────

/** Kept by name: the Empresa threshold the owner chose (2026-12-09). */
export const AD_FREE_EMPRESA_MIN = AD_FREE_PLAN_MIN.empresa
export const AD_FREE_COMPLETO_MIN = AD_FREE_PLAN_MIN.completo

/**
 * `none`: no period; `aporte`: the ad-free period (the Lector plan); `completo` and `empresa`:
 * above their thresholds in twelve months.
 */
export type AdFreeTier = 'none' | 'aporte' | 'completo' | 'empresa'

const TIER_RANK: Record<AdFreeTier, number> = { none: 0, aporte: 1, completo: 2, empresa: 3 }

/** Whether `tier` includes everything `atLeast` gives. */
export function tierAtLeast(tier: AdFreeTier | null | undefined, atLeast: AdFreeTier): boolean {
  return TIER_RANK[tier ?? 'none'] >= TIER_RANK[atLeast]
}

/** The plan one amount reaches on its own (what «Otro monto» shows), or null below the minimum. */
export function planForAmount(amount: number, currency: AdFreeCurrency): AdFreePlan | null {
  const cents = Math.round(amount * 100)
  let reached: AdFreePlan | null = null
  for (const plan of AD_FREE_PLAN_ORDER) {
    if (cents >= Math.round(AD_FREE_PLAN_MIN[plan][currency] * 100)) reached = plan
  }
  return reached
}

export interface TierDonation {
  amount: number
  currency: AdFreeCurrency
  approvedAt: Date | string
  /** 1 for a monthly charge (it gives its `plan` for its month and is not added up). */
  months?: number | null
  /** The plan a monthly charge paid for. */
  plan?: AdFreePlan | null
}

/**
 * Until when the donations keep the account at or above `min`, or null if they do not. One-off
 * donations: for each currency, the newest are added until they reach the threshold; the oldest of
 * that set decides the end (it leaves the twelve-month window first). A monthly charge is not added
 * up: it gives the plan it paid for, for its month (plus the grace days). The latest end wins.
 */
export function tierUntil(
  approved: TierDonation[],
  min: Readonly<Record<AdFreeCurrency, number>>,
  now = new Date()
): Date | null {
  let best: Date | null = null
  const consider = (end: Date) => {
    if (end.getTime() > now.getTime() && (!best || end > best)) best = end
  }
  const valid = approved
    .filter(d => Number.isFinite(d.amount) && d.amount > 0)
    .map(d => ({ ...d, at: new Date(d.approvedAt) }))
    .filter(d => !Number.isNaN(d.at.getTime()) && d.at.getTime() <= now.getTime())
  for (const d of valid) {
    if (d.months !== 1 || !d.plan) continue
    // The monthly plan reaches `min` when its own one-off threshold does.
    if (AD_FREE_PLAN_MIN[d.plan][d.currency] >= min[d.currency]) {
      consider(addDays(addMonths(d.at, 1), AD_FREE_MONTHLY_GRACE_DAYS))
    }
  }
  for (const currency of Object.keys(min) as AdFreeCurrency[]) {
    const dated = valid
      .filter(d => d.currency === currency && d.months !== 1)
      .sort((a, b) => b.at.getTime() - a.at.getTime())
    // Cents, so 49,99 + 0,01 reaches 50 exactly.
    const threshold = Math.round(min[currency] * 100)
    let sum = 0
    for (const d of dated) {
      sum += Math.round(d.amount * 100)
      if (sum < threshold) continue
      consider(addMonths(d.at, AD_FREE_MONTHS))
      break
    }
  }
  return best
}

/** Until when the account stays Empresa, or null if it is not. */
export function empresaUntil(approved: TierDonation[], now = new Date()): Date | null {
  return tierUntil(approved, AD_FREE_EMPRESA_MIN, now)
}

/** Until when the account stays Completo (or above), or null if it is not. */
export function completoUntil(approved: TierDonation[], now = new Date()): Date | null {
  return tierUntil(approved, AD_FREE_COMPLETO_MIN, now)
}

/** The account's tier. A site owner's account (complimentary) is Empresa, with no end. */
export function adFreeTier(
  s: {
    active: boolean
    complimentary?: boolean
    empresaUntil?: Date | string | null
    completoUntil?: Date | string | null
  },
  now = new Date()
): AdFreeTier {
  if (s.complimentary) return 'empresa'
  if (isAdFreeActive(s.empresaUntil ?? null, now)) return 'empresa'
  if (isAdFreeActive(s.completoUntil ?? null, now)) return 'completo'
  return s.active ? 'aporte' : 'none'
}

// ── Who sees ads on this page view ──────────────────────────────────────────────────────────────

/** `unknown` during SSR, hydration and while a signed-in visitor waits for the server. */
export type ViewerStatus = 'unknown' | 'ads' | 'free'

/** The AdSense loader goes in only once the viewer is known to see ads. */
export function viewerLoadsAdsense(status: ViewerStatus): boolean {
  return status === 'ads'
}

/** Manual units and the sponsored row stay for everyone but a confirmed donor (no layout shift). */
export function viewerShowsAds(status: ViewerStatus): boolean {
  return status !== 'free'
}

/**
 * Whether nobody is signed in, as far as this page load can tell. Until the first auth state is
 * known (a slow phone restoring its session) the answer is `unknown`, never `signed-out`: treating
 * it as signed out would erase a donor's marker and load the ads.
 */
export function sessionVerdict(s: {
  ready: boolean
  hasUser: boolean
}): 'signed-in' | 'signed-out' | 'unknown' {
  if (s.hasUser) return 'signed-in'
  return s.ready ? 'signed-out' : 'unknown'
}

/** Remembered in localStorage so a page load can decide without waiting for the server. */
export const AD_FREE_HINT_KEY = 'cu_adfree_v1'

/**
 * The mark on `<html>` that says "this viewer browses without ads", set before the first paint by
 * the head script (nuxt.config.ts → PREPAINT_ADFREE_SCRIPT) from a donor's hint and kept in step
 * by plugins/ad-free.client.ts. critical.css and the layout read it so the reserved ad boxes, the
 * rail column and the «Quitar anuncios» entries (`.cu-ads-only`) are never painted for a donor.
 */
export const AD_FREE_PREPAINT_ATTR = 'data-cu-adfree'

export interface AdFreeHint {
  uid: string
  until: string | null
  checkedAt: string
}

/** How long a "this account has no period" answer is trusted before waiting for the server again. */
const NON_DONOR_HINT_MS = 12 * 3_600_000

export function parseHint(raw: string | null): AdFreeHint | null {
  if (!raw) return null
  try {
    const value = JSON.parse(raw) as Partial<AdFreeHint>
    if (typeof value?.uid !== 'string' || !value.uid) return null
    if (typeof value.checkedAt !== 'string') return null
    if (value.until !== null && typeof value.until !== 'string') return null
    return { uid: value.uid, until: value.until, checkedAt: value.checkedAt }
  } catch {
    return null
  }
}

/**
 * What a page load does before the server answers: a donor whose period has not ended holds the
 * ads at once; an account checked recently and without a period lets them in at once; anything
 * else waits (and only a browser with a saved session actually waits: plugins/ad-free.client.ts).
 */
export function decideFromHint(
  hint: AdFreeHint | null,
  now: Date
): { status: ViewerStatus | 'wait'; revalidate: boolean } {
  if (!hint) return { status: 'wait', revalidate: true }
  if (isAdFreeActive(hint.until, now)) return { status: 'free', revalidate: true }
  const checked = new Date(hint.checkedAt).getTime()
  if (Number.isFinite(checked) && now.getTime() - checked < NON_DONOR_HINT_MS) {
    return { status: 'ads', revalidate: true }
  }
  return { status: 'wait', revalidate: true }
}
