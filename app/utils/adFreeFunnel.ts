// app/utils/adFreeFunnel.ts
//
// Where and how often the ad-free offer is shown, and the GA4 ecommerce payload that measures it.
// The funnel uses GA4's recommended events (view_promotion → select_promotion → view_item →
// begin_checkout → purchase) so the standard funnel and promotion reports work without custom
// definitions, and `purchase` carries `transaction_id` so GA4 counts a confirmation once.
import {
  AD_FREE_FOUNDER,
  AD_FREE_MONTHS,
  AD_FREE_PLAN_ORDER,
  formatAdFreeAmount,
  orderMonths,
  type AdFreeCurrency,
  type AdFreePeriod,
  type AdFreePlan,
  type AdFreeProvider,
} from './adFree'

export const AD_FREE_ITEM_ID = 'sin-anuncios-12-meses'
export const AD_FREE_MONTHLY_ITEM_ID = 'sin-anuncios-mensual'
export const AD_FREE_FOUNDER_ITEM_ID = 'sin-anuncios-24-meses'
export const AD_FREE_PROMOTION = { id: 'sin-anuncios', name: 'Navegá sin anuncios' } as const

/** Where the offer was shown: the `creative_slot` of the promotion events. */
export type AdFreeSlot =
  | 'empresas'
  | 'api-keys'
  | 'monitor'
  | 'content-end'
  | 'content-end-link'
  | 'donation-card'
  | 'donation-section'
  | 'account-menu'
  | 'footer'
  | 'ad-label'
  /** The app-bar button on every page with ads (components/AdFreeHeaderButton.vue). */
  | 'header'
  /** The lead desks (components/LeadDesk.vue): the unlock panel, a censored number, the .vcf. */
  | 'lead-desk'
  | 'lead-desk-row'
  /** «Ver los números» del popup de WhatsApp de una fila (components/LeadWhatsappDialog.vue). */
  | 'lead-desk-whatsapp'
  | 'lead-desk-download'
  | 'lead-desk-alert'
  /** Under «Ahorrás $ X» of the home converter (pages/index.vue), when the saving pays a plan. */
  | 'converter-savings'

/** Pages with ads seen in this browser (one per route change), the engagement signal. */
export const NUDGE_PAGEVIEWS_KEY = 'cu_adfree_pv'
/** When the reader closed the card ("No, gracias"). */
export const NUDGE_DISMISS_KEY = 'cu_adfree_nudge_dismissed'
/** The card already appeared in this session (sessionStorage). */
export const NUDGE_SESSION_KEY = 'cu_adfree_nudge_session'

/** The card waits for a reader who comes back for a second page with ads: that reader is the one
 * who buys "without ads"; a single visit from Google is not. */
export const NUDGE_MIN_PAGEVIEWS = 2

/** Pages with ads read this calendar month in this browser: `YYYY-MM:<count>` (localStorage). */
export const MONTH_READS_KEY = 'cu_adfree_month'
/** From this many pages the card says how many the reader read (The Guardian's article count). */
export const MONTH_READS_SHOWN = 3

/**
 * One more page this month: the new stored value and the count. A month that changed starts over,
 * so the number the card shows is always "this month", never a lifetime total that only grows.
 */
export function bumpMonthReads(raw: string | null, now: Date): { raw: string; count: number } {
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const match = /^(\d{4}-\d{2}):(\d{1,5})$/.exec(raw ?? '')
  const previous = match && match[1] === month ? Number(match[2]) : 0
  const count = Math.min(99_999, previous + 1)
  return { raw: `${month}:${count}`, count }
}
export const NUDGE_DISMISS_DAYS = 30

export function nudgeVariant(opts: {
  pageViews: number
  dismissedAt: number | null
  cardShownThisSession: boolean
  now: number
}): 'card' | 'link' {
  if (opts.pageViews < NUDGE_MIN_PAGEVIEWS) return 'link'
  if (opts.cardShownThisSession) return 'link'
  if (
    opts.dismissedAt !== null &&
    Number.isFinite(opts.dismissedAt) &&
    opts.now - opts.dismissedAt < NUDGE_DISMISS_DAYS * 86_400_000
  ) {
    return 'link'
  }
  return 'card'
}

/** "$ 33" a month for $ 400: the price read as what it costs per month of reading. */
export function monthlyEquivalent(
  amount: number,
  currency: AdFreeCurrency,
  months = AD_FREE_MONTHS
): string {
  const monthly = amount / months
  return formatAdFreeAmount(
    currency === 'UYU' ? Math.round(monthly) : Math.round(monthly * 100) / 100,
    currency
  )
}

/** Sólo las opciones públicas del formulario sobreviven al cambio de página durante el acceso. */
export function monthlyReturnPath(path: string, plan: AdFreePlan, provider: AdFreeProvider) {
  return `${path}?periodo=mes&plan=${plan}&medio=${provider}`
}

export function initialOffer(
  query: { plan?: unknown; periodo?: unknown; medio?: unknown },
  providers: readonly AdFreeProvider[]
): { plan: AdFreePlan; period: AdFreePeriod; provider: AdFreeProvider } {
  return {
    plan: AD_FREE_PLAN_ORDER.find(p => p === query.plan) ?? 'lector',
    period: query.periodo === 'mes' ? 'month' : 'once',
    provider: providers.find(p => p === query.medio) ?? providers[0] ?? 'mercadopago',
  }
}

export interface AdFreeItemChoice {
  period: AdFreePeriod
  plan?: AdFreePlan | 'otro' | null
  founder?: boolean
}

/**
 * One item per charge. Never infer the choice from the price: a free amount can match a plan
 * exactly, and the benefits reached by adding previous donations are a different question.
 * The two-argument call keeps the original payload for one-off orders without choice data.
 */
export function adFreeItems(amount: number, _currency: AdFreeCurrency, choice?: AdFreeItemChoice) {
  const monthly = choice?.period === 'month'
  const plan = choice?.plan
  const variant = !monthly && plan === 'otro' ? 'otro' : AD_FREE_PLAN_ORDER.find(p => p === plan)
  const founder = choice?.founder === true && (!monthly || plan === AD_FREE_FOUNDER.plan)
  const months = orderMonths({ founder })
  return [
    {
      item_id: monthly
        ? AD_FREE_MONTHLY_ITEM_ID
        : founder
          ? AD_FREE_FOUNDER_ITEM_ID
          : AD_FREE_ITEM_ID,
      item_name: monthly
        ? 'Navegá sin anuncios (mensual)'
        : `Navegá sin anuncios (${months} meses)`,
      item_category: 'aporte',
      ...(choice && { item_category2: monthly ? 'mensual' : 'pago-unico' }),
      ...(founder && { item_category3: 'fundador' }),
      ...(variant && { item_variant: variant }),
      price: amount,
      quantity: 1,
    },
  ]
}

/** Whether any payment medium is configured: without one the offer is a dead end, so no entry
 * point links to it. */
export function adFreeOffered(config: { mercadopago?: boolean; paypal?: boolean } | undefined) {
  return Boolean(config?.mercadopago || config?.paypal)
}

export function promotionParams(slot: AdFreeSlot) {
  return {
    promotion_id: AD_FREE_PROMOTION.id,
    promotion_name: AD_FREE_PROMOTION.name,
    creative_slot: slot,
  }
}

/**
 * The ask at the moment of value: the converter just showed how much the best house saves against
 * the market average. Only when that saving, in pesos, already covers the cheapest plan (the ask
 * then reads as «part of what you saved»), and only in Spanish, the audience the plans are priced for.
 */
export function savingsAskShown(savingsUyu: number, locale: string, planMinUyu: number): boolean {
  return locale === 'es' && Number.isFinite(savingsUyu) && savingsUyu >= planMinUyu
}

/**
 * The card's title around the turn of the year, when people plan the year ahead (and the
 * aguinaldo arrives): an honest frame with no deadline, no countdown and no claim about what others
 * do. December asks about next year, the first half of January about this one; otherwise null and
 * the card keeps its usual title. Uruguay's clock (UTC−3, no daylight saving since 2015).
 */
export function seasonalNudgeTitle(now: number): string | null {
  const uy = new Date(now - 3 * 3_600_000)
  const year = uy.getUTCFullYear()
  const month = uy.getUTCMonth()
  if (month === 11) return `¿Empezás ${year + 1} sin anuncios?`
  if (month === 0 && uy.getUTCDate() <= 15) return `¿Arrancás ${year} sin anuncios?`
  return null
}

// ── «Socio fundador» (utils/adFree.ts AD_FREE_FOUNDER) ─────────────────────────────────────────
// Every number these lines print comes from GET /api/ad-free/founders, counted from real payments,
// and the close date is fixed: urgency from true limits, never a counter that resets.

export const FOUNDER_PROMOTION = { id: 'socio-fundador', name: 'Socio fundador' } as const

/** What the page and the card read (server/api/ad-free/founders.get.ts). */
export interface FounderOffer {
  open: boolean
  spots: number
  taken: number
  left: number
  endsAt: string
  daysLeft: number
  lastJoinedAt: string | null
}

/**
 * Below this many founders the card does not print «quedan N de 100»: «quedan 99» reads as
 * «nobody joined», which argues against joining. It prints the limit instead («los primeros 100»),
 * just as true.
 */
export const FOUNDER_COUNT_SHOWN = 5

export function founderPromotionParams(slot: AdFreeSlot) {
  return {
    promotion_id: FOUNDER_PROMOTION.id,
    promotion_name: FOUNDER_PROMOTION.name,
    creative_slot: slot,
  }
}

/** The close as a phrase: «cierra hoy», «cierra mañana», «cierra en 12 días». */
export function founderCloseText(daysLeft: number): string {
  if (daysLeft <= 1) return 'cierra hoy'
  if (daysLeft === 2) return 'cierra mañana'
  return `cierra en ${daysLeft} días`
}

/** «el 31/1», the fixed close date in Uruguay's calendar. */
export function founderCloseDate(endsAt: string): string {
  // The instant is midnight of the next day in Uruguay: the last day is the one before.
  const uy = new Date(Date.parse(endsAt) - 3 * 3_600_000 - 1)
  return `${uy.getUTCDate()}/${uy.getUTCMonth() + 1}`
}

/** «Quedan 73 de 100 lugares» once enough joined, else «Sólo para los primeros 100». */
export function founderSpotsText(offer: Pick<FounderOffer, 'taken' | 'left' | 'spots'>): string {
  if (offer.taken < FOUNDER_COUNT_SHOWN) return `Sólo para los primeros ${offer.spots}`
  return offer.left === 1
    ? `Queda 1 lugar de ${offer.spots}`
    : `Quedan ${offer.left} de ${offer.spots} lugares`
}

/** «hace 3 horas», «hace 2 días», for the last founder who joined; null without one. */
export function joinedAgoText(iso: string | null, now: number): string | null {
  if (!iso) return null
  const ms = now - Date.parse(iso)
  if (!Number.isFinite(ms) || ms < 0) return null
  const hours = Math.floor(ms / 3_600_000)
  if (hours < 1) return 'hace menos de una hora'
  if (hours < 24) return hours === 1 ? 'hace 1 hora' : `hace ${hours} horas`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'ayer' : `hace ${days} días`
}

/** The offer page with the founder choice made: monthly, Lector, founder price. */
export const FOUNDER_QUERY = 'periodo=mes&plan=lector&fundador=1'
/** The same offer paid once, with the card form already open. */
export const FOUNDER_ONCE_QUERY = 'plan=lector&fundador=1&tarjeta=1'
