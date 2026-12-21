// Las ofertas estructuradas de la segunda fuente (Tengui), del lado de la pantalla.
//
// `utils/bankosBenefit.ts` saca el número de SU tarjeta leyendo una frase. Acá no hay frase que
// leer: la fuente ya trae cada nivel como «estos productos, este porcentaje», así que la pregunta
// «¿cuánto me toca?» se contesta comparando productos, sin interpretar texto.
//
// REGLAS (las mismas de siempre, precisión sobre recall):
//   - Cada producto + porcentaje es una oferta aparte. Nunca se suman ni se promedian.
//   - Un número es «exacto» sólo si la oferta alcanza seguro a la tarjeta del visitante. Si la
//     oferta nombra productos y no se sabe cuál tiene, es un techo («hasta N%»).
//   - `kind: unknown` (la fuente no dice si es crédito o débito) nunca da un número exacto.
//   - `days: null` con `daysConfirmed: false` es «día sin confirmar», no «todos los días».
import type { BenefitKind, CardProduct, ResolvedBenefit } from './bankosBenefit'
import { dayRestrictionLabel } from './bankos'

/** La oferta tal como viaja en la lista: lo justo para resolver, ordenar y marcar. */
export interface CompactOffer {
  id: string
  bankId: string
  kind: 'credit' | 'debit' | 'unknown'
  /** Productos del nivel (ids de la fuente). Vacío = todas las tarjetas de ese emisor y tipo. */
  productIds: string[]
  percentage: number | null
  extra: string | null
  /** Días ISO (1 = lunes … 7 = domingo). null = todos los días, o sin dato si `daysConfirmed` es false. */
  days: number[] | null
  daysConfirmed: boolean
  endsAt: string | null
  /** La oferta sólo vale en estos locales. Ausente = en toda la marca. */
  locationIds?: string[]
  /** La fuente nombra un alcance («sólo en Maldonado») que no se pudo ubicar en un local. */
  scopeUnresolved?: boolean
  /** El tope o cupo, con la frase de la fuente («Tope de $500 por mes»). */
  cap?: string
  /** Los productos del nivel en palabras («Visa Infinite, Mastercard Black»). */
  cardLabel?: string
}

/** Lo que se sabe de una marca además de sus locales. Sólo viajan los campos que existen. */
export interface BrandFacts {
  logoUrl?: string
  reviews?: { rating: number; count: number }
  priceLevel?: number
  firstSeenAt?: string
  offers?: CompactOffer[]
}

/** Donde viven las imágenes que el sitio aloja (bucket propio detrás de Cloudflare). */
export const OWN_ASSET_HOST = 'fotos.cambio-uruguay.com'

/**
 * El logo sólo si está alojado por el sitio. Los de la fuente salen de un servicio gratuito de su
 * autor: enlazarlos desde acá gastaría SU cuota con NUESTRO tráfico, así que no se muestran hasta
 * que haya una copia propia.
 */
export function ownLogoUrl(url: string | null | undefined): string {
  if (typeof url !== 'string' || !url.startsWith(`https://${OWN_ASSET_HOST}/`)) return ''
  return url
}

/** Un producto del catálogo de la fuente («Visa Platinum» de Itaú crédito). */
export interface SourceProduct {
  id: string
  bankId: string
  kind: 'credit' | 'debit' | 'unknown'
  name: string
}

/**
 * Producto elegido en la página (`BANKOS_CARD_PRODUCTS`) → productos de la fuente que son esa
 * tarjeta. Tabla explícita, sin comparar nombres. Un producto que no figura acá no tiene
 * equivalencia conocida: se trata como si no hubiera elegido (techo). Uno que figura con la lista
 * VACÍA es una afirmación: la fuente no tiene ofertas propias para esa tarjeta, y sólo le tocan
 * las que no nombran ningún producto.
 *
 * Donde la fuente junta dos productos nuestros en uno («Black o Infinite»), los dos apuntan a él.
 * Donde nosotros juntamos dos de ella (BBVA Platinum, que ella separa por red), van los dos: si
 * difieren, la respuesta es un techo.
 */
export const SOURCE_PRODUCT_IDS: Readonly<Record<string, Readonly<Record<string, string[]>>>> = {
  itau_debit: {
    comun: [],
    volar: ['itau-volar-debito'],
    'personal-bank': ['itau-pb-debito'],
  },
  itau_credit: {
    clasica: ['itau-credito'],
    platinum: ['itau-platinum'],
    infinite: ['itau-visa-infinite'],
    black: ['itau-master-black'],
  },
  bbva_credit: {
    internacional: ['bbva-oro'],
    oro: ['bbva-oro'],
    platinum: ['bbva-mc-platinum', 'bbva-visa-platinum'],
    black: ['bbva-black'],
    infinite: ['bbva-black'],
  },
  santander_credit: {
    clasica: ['santander-credito'],
    select: ['santander-select'],
    platinum: ['santander-platinum'],
    infinite: ['santander-infinite'],
    black: ['santander-infinite'],
    private: ['santander-private'],
  },
  santander_debit: {
    clasica: ['santander-debito'],
    select: ['santander-debito-select'],
  },
  scotiabank_credit: {
    clasica: ['scotia-clasica'],
    gold: ['scotia-platinum'],
    platinum: ['scotia-platinum'],
    infinite: ['scotia-platinum'],
    'amex-platinum': ['scotia-amex-platinum'],
  },
  scotiabank_debit: {
    clasica: ['scotia-debito'],
    premium: ['scotia-debito-premium'],
  },
  brou_credit: {
    visa: ['brou-visa-oro'],
    'visa-platinum': ['brou-visa-platinum'],
    'visa-infinite': ['brou-visa-infinite'],
    mc: ['brou-recompensa-oro'],
    'mc-platinum': ['brou-recompensa-platinum'],
    'mc-black': ['brou-recompensa-black'],
  },
  brou_debit: {
    visa: ['brou-visa-debito'],
    mc: ['brou-recompensa-debito'],
  },
}

/** Los productos de la fuente que son la tarjeta elegida; null = no eligió o no hay equivalencia. */
export function sourceProductIds(cardId: string, product: CardProduct | null): string[] | null {
  return (product && SOURCE_PRODUCT_IDS[cardId]?.[product.id]) ?? null
}

// ────────────────────────────────────────────────────────────────────────────
// Puntaje
// ────────────────────────────────────────────────────────────────────────────

export const BAYES_PRIOR_RATING = 4.3
export const BAYES_PRIOR_COUNT = 50

/**
 * Puntaje que no deja a un local con dos opiniones de 5 estrellas por encima de uno con mil de
 * 4,7: cada marca arranca con 50 opiniones de 4,3 y las suyas la mueven desde ahí.
 */
export function bayesianRating(rating: number, reviewCount: number): number {
  const count = Number.isFinite(reviewCount) && reviewCount > 0 ? reviewCount : 0
  const value = Number.isFinite(rating) ? rating : BAYES_PRIOR_RATING
  return (value * count + BAYES_PRIOR_RATING * BAYES_PRIOR_COUNT) / (count + BAYES_PRIOR_COUNT)
}

/**
 * «Mejor puntuados»: mayor nota primero y, a igual nota, la que más opiniones sostienen. Entre los
 * 5,0 encabezaban locales sin ninguna opinión contada (397 de 412, 21/12/2026) por delante de uno
 * con 454.
 */
export function compareByRating(
  a: { rating?: number | null; reviewCount?: number | null },
  b: { rating?: number | null; reviewCount?: number | null }
): number {
  return (b.rating || 0) - (a.rating || 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0)
}

// ────────────────────────────────────────────────────────────────────────────
// Fechas
// ────────────────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000
export const ENDS_SOON_DAYS = 7
export const NEW_BRAND_DAYS = 14

const dayOf = (iso: string | null | undefined): string | null =>
  typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null

/** Días que faltan para `iso` contando desde `today` (los dos AAAA-MM-DD). null = sin fecha. */
export function daysUntil(iso: string | null | undefined, today: string): number | null {
  const day = dayOf(iso)
  const from = dayOf(today)
  if (!day || !from) return null
  return Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

/** ¿La oferta sigue vigente hoy? Sin fecha de fin, sí. */
export function offerIsCurrent(offer: Pick<CompactOffer, 'endsAt'>, today: string): boolean {
  const left = daysUntil(offer.endsAt, today)
  return left == null || left >= 0
}

/** Termina en una semana o menos. */
export function endsSoon(offer: Pick<CompactOffer, 'endsAt'>, today: string): boolean {
  const left = daysUntil(offer.endsAt, today)
  return left != null && left >= 0 && left <= ENDS_SOON_DAYS
}

/** La marca apareció en la fuente en las últimas dos semanas. */
export function isNewBrand(firstSeenAt: string | null | undefined, today: string): boolean {
  const ago = daysUntil(today, firstSeenAt ?? '')
  return ago != null && ago >= 0 && ago <= NEW_BRAND_DAYS
}

const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

/** «31 de diciembre», y con el año cuando no es el de hoy. '' si no es una fecha. */
export function longDay(iso: string | null | undefined, today: string): string {
  const day = dayOf(iso)
  if (!day) return ''
  const [year, month, date] = day.split('-').map(Number)
  const name = MONTHS[(month ?? 0) - 1]
  if (!name || !date) return ''
  const sameYear = dayOf(today)?.slice(0, 4) === String(year)
  return `${date} de ${name}${sameYear ? '' : ` de ${year}`}`
}

/**
 * «20 de diciembre» para el momento en que se leyó una fuente: el día de Montevideo, no el de UTC.
 * `generatedAt` es una marca de hora, y cortarla en la «T» daba el día siguiente desde las 21:00 de
 * Uruguay («leído el 21» mientras la página decía «lectura del 20»). Una fecha suelta AAAA-MM-DD se
 * toma tal cual.
 */
export function readDay(iso: string | null | undefined, today: string): string {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso))
    return longDay(iso, today)
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return ''
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(at)
  return longDay(day, today)
}

/** «Termina hoy», «Termina mañana», «Termina en 5 días» o «Hasta el 28 de febrero». '' sin fecha. */
export function endsLabel(offer: Pick<CompactOffer, 'endsAt'>, today: string): string {
  const left = daysUntil(offer.endsAt, today)
  if (left == null || left < 0) return ''
  if (left === 0) return 'Termina hoy'
  if (left === 1) return 'Termina mañana'
  if (left <= ENDS_SOON_DAYS) return `Termina en ${left} días`
  return `Hasta el ${longDay(offer.endsAt, today)}`
}

/** Los días de la oferta en palabras; «Días sin confirmar» cuando la fuente no los dice. */
export function offerDaysLabel(offer: Pick<CompactOffer, 'days' | 'daysConfirmed'>): string {
  if (offer.days?.length) return dayRestrictionLabel(offer.days) || 'todos los días'
  return offer.daysConfirmed ? 'todos los días' : 'Días sin confirmar'
}

/** Nivel de precio de la fuente (1–4) como «$», «$$»… '' si no hay dato. */
export function priceLevelLabel(level: number | null | undefined): string {
  return Number.isInteger(level) && (level as number) >= 1 && (level as number) <= 4
    ? '$'.repeat(level as number)
    : ''
}

const CAP_WORDS = /\b(?:tope|topes|cupo|cupos|reintegro m[aá]ximo|m[aá]ximo de reintegro)\b/i
const CAP_MAX = 140

/**
 * La condición que habla de tope o cupo, tal cual la escribe la fuente. No se lee el monto: un
 * tope «por mes», «por compra» o «por socio» son cosas distintas y la frase ya lo dice.
 */
export function capPhrase(conditions: readonly string[] | null | undefined): string {
  for (const condition of conditions ?? []) {
    const text = String(condition ?? '').trim()
    // «Aplican topes, vigencia y condiciones de cada campaña» no dice ningún tope.
    if (!text || text.length > CAP_MAX || !CAP_WORDS.test(text) || !/\d/.test(text)) continue
    return text
  }
  return ''
}

// ────────────────────────────────────────────────────────────────────────────
// ¿Cuánto me toca?
// ────────────────────────────────────────────────────────────────────────────

export interface StructuredBenefit extends ResolvedBenefit {
  /** La oferta que da el número (la de mayor porcentaje entre las que le tocan). */
  offer: CompactOffer | null
  /** La fuente no dice si la oferta es de crédito o de débito. */
  kindUnconfirmed: boolean
}

export interface ResolveInput {
  bankId: string
  kind: BenefitKind
  cardId: string
  /** El producto elegido, o null si no eligió (o la tarjeta no tiene productos). */
  product: CardProduct | null
  /** El local de la fila; las ofertas con alcance sólo cuentan en sus locales. */
  locationId?: string
  today: string
  /** Catálogo de productos de la fuente, para saber si una oferta alcanza a TODOS los del emisor. */
  products?: readonly SourceProduct[]
}

const NO_BENEFIT: StructuredBenefit = {
  applies: false,
  pct: null,
  exact: false,
  bonusPct: null,
  twoForOne: false,
  dependsOnProduct: false,
  label: '',
  offer: null,
  kindUnconfirmed: false,
}

const isTwoForOne = (extra: string | null): boolean => /\b2\s*x\s*1\b/i.test(extra ?? '')

/** Las ofertas de un emisor y tipo de tarjeta que valen hoy en este local. */
export function offersFor(
  offers: readonly CompactOffer[] | null | undefined,
  input: Pick<ResolveInput, 'bankId' | 'kind' | 'locationId' | 'today'>
): CompactOffer[] {
  return (offers ?? []).filter(
    offer =>
      offer.bankId === input.bankId &&
      (offer.kind === input.kind || offer.kind === 'unknown') &&
      offerIsCurrent(offer, input.today) &&
      (!offer.locationIds || !input.locationId || offer.locationIds.includes(input.locationId))
  )
}

function rank(offer: CompactOffer): number {
  return offer.percentage ?? (isTwoForOne(offer.extra) ? 50 : 0)
}

/**
 * Qué le toca al visitante con las ofertas estructuradas de un emisor en una marca.
 * `null` cuando no hay ninguna oferta estructurada que mirar (manda el texto).
 */
export function resolveOffers(
  offers: readonly CompactOffer[] | null | undefined,
  input: ResolveInput
): StructuredBenefit | null {
  const pool = offersFor(offers, input)
  if (!pool.length) return null

  const mine = sourceProductIds(input.cardId, input.product)
  // Con producto elegido y equivalencia conocida, quedan las ofertas que lo nombran y las que no
  // nombran ninguno (valen para todas).
  const fitting = mine
    ? pool.filter(o => !o.productIds.length || o.productIds.some(id => mine.includes(id)))
    : pool
  if (!fitting.length) return { ...NO_BENEFIT }

  const top = fitting.reduce((best, offer) => (rank(offer) > rank(best) ? offer : best))
  const distinct = new Set(fitting.map(rank))
  const kindUnconfirmed = top.kind === 'unknown'

  // ¿El número de arriba le toca seguro?
  let reaches: boolean
  if (mine) {
    // Varios productos de la fuente para una tarjeta nuestra: tienen que coincidir todos. Sin
    // ninguno (la fuente no distingue esa tarjeta), vale la oferta que no nombra productos.
    const tops = fitting.filter(o => rank(o) === rank(top))
    reaches = mine.length
      ? mine.every(id => tops.some(o => !o.productIds.length || o.productIds.includes(id)))
      : tops.some(o => !o.productIds.length)
  } else {
    // Sin producto: sólo si la oferta alcanza a todas las tarjetas de ese emisor y tipo.
    const all = (input.products ?? [])
      .filter(p => p.bankId === input.bankId && p.kind === input.kind)
      .map(p => p.id)
    reaches = fitting.some(
      o =>
        rank(o) === rank(top) &&
        (!o.productIds.length || (all.length > 0 && all.every(id => o.productIds.includes(id))))
    )
  }
  const exact = top.percentage != null && distinct.size === 1 && reaches && !kindUnconfirmed
  const twoForOne = fitting.some(o => isTwoForOne(o.extra))
  const pct = top.percentage
  return {
    applies: true,
    pct,
    exact,
    bonusPct: null,
    twoForOne,
    // Elegir el producto cambiaría la respuesta: hay ofertas por producto y todavía no dijo cuál.
    dependsOnProduct: !mine && fitting.some(o => o.productIds.length > 0) && !reaches,
    label: pct == null ? (twoForOne ? '2x1' : '') : exact ? `${pct}%` : `hasta ${pct}%`,
    offer: top,
    kindUnconfirmed,
  }
}

// ────────────────────────────────────────────────────────────────────────────
// «Condiciones y bases»: el detalle de una marca (GET /api/bankos/offers/<brandId>)
// ────────────────────────────────────────────────────────────────────────────

/** Una oferta con todo lo que publica la fuente. */
export interface BrandOfferDetail {
  id: string
  /** Los productos del nivel en palabras («Visa Infinite, Mastercard Black»). */
  cardLabel: string
  kind: 'credit' | 'debit' | 'unknown'
  percentage: number | null
  extra: string | null
  /** El titular de la fuente, sin tocar. */
  text: string
  days: number[] | null
  daysConfirmed: boolean
  startsAt: string | null
  endsAt: string | null
  /** El alcance que escribe la fuente («Maldonado», «18 de Julio 1906»). */
  branchScope: string | null
  /** false = la fuente nombra un alcance que no se pudo ubicar en un local. */
  scopeResolved: boolean
  termsUrl: string | null
  conditions: string[]
}

export interface BrandOffersIssuer {
  bankId: string
  bankName: string
  /** La frase de Bankos, cuando Bankos publica este beneficio. */
  bankos: { credit: string | null; debit: string | null; days: number[] | null } | null
  /** Las ofertas por producto de Tengui. */
  offers: BrandOfferDetail[]
}

export interface BrandOffersResponse {
  brandId: string
  brandName: string
  sources: import('./bankos').DiscountSourcesState
  issuers: BrandOffersIssuer[]
}

/** «Crédito», «Débito» o «Sin confirmar si es crédito o débito». */
export function offerKindLabel(kind: 'credit' | 'debit' | 'unknown'): string {
  return kind === 'credit'
    ? 'Crédito'
    : kind === 'debit'
      ? 'Débito'
      : 'Sin confirmar si es crédito o débito'
}

/** «20%», «2x1», «20% + 12 cuotas»: el beneficio de una oferta en una línea. */
export function offerHeadline(offer: Pick<BrandOfferDetail, 'percentage' | 'extra'>): string {
  const pct = offer.percentage != null ? `${offer.percentage}%` : ''
  const extra = (offer.extra ?? '').trim()
  return [pct, extra].filter(Boolean).join(' + ')
}

/** «Del 1 de diciembre al 28 de febrero», «Hasta el 28 de febrero», «Desde el 1 de diciembre» o ''. */
export function validityLabel(
  offer: Pick<BrandOfferDetail, 'startsAt' | 'endsAt'>,
  today: string
): string {
  const from = longDay(offer.startsAt, today)
  const to = longDay(offer.endsAt, today)
  // Una fecha de inicio que ya pasó no le dice nada a quien está por comprar.
  const upcoming = (daysUntil(offer.startsAt, today) ?? -1) > 0
  if (upcoming && to) return `Del ${from} al ${to}`
  if (upcoming) return `Desde el ${from}`
  return to ? `Hasta el ${to}` : ''
}

/** El texto con que sale un reporte de error de una oferta: dice cuál, sin datos del visitante. */
export function offerReportMessage(input: {
  brandName: string
  brandId: string
  bankName: string
  offerId?: string
  note: string
}): string {
  const where = [
    `Descuento con error: ${input.brandName} (${input.brandId})`,
    input.bankName,
    input.offerId ? `oferta ${input.offerId}` : '',
  ]
    .filter(Boolean)
    .join(' · ')
  return `${where}\n\n${input.note.trim()}`
}

/** Para comparar condiciones: sin tildes, mayúsculas, signos ni espacios de más. */
function conditionKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * Las condiciones de una oferta sin repetidas: fuera las iguales y las que otra de la misma lista
 * ya dice entera («Descuento no acumulable con otras campañas vigentes» junto a «… vigentes ni
 * aplica para eventos»). Conserva el orden y la forma de la fuente.
 */
export function distinctConditions(conditions: readonly string[]): string[] {
  const keyed = conditions
    .map(text => ({ text: text.trim(), key: conditionKey(text) }))
    .filter(c => c.key)
  const kept: Array<{ text: string; key: string }> = []
  for (const c of keyed) {
    if (kept.some(k => k.key === c.key)) continue
    if (keyed.some(o => o.key !== c.key && o.key.includes(c.key))) continue
    kept.push(c)
  }
  return kept.map(c => c.text)
}

/**
 * Las condiciones de un emisor repartidas: las que valen para TODAS sus ofertas van una vez
 * arriba, y cada oferta muestra sólo las suyas. Tengui repite las mismas ocho bases en cada
 * producto (Infinite crédito, Infinite débito, Platinum, Internacional…), y el diálogo era la
 * misma lista cuatro veces (20/12/2026). Con una sola oferta no hay nada que repartir.
 */
export function splitSharedConditions(
  offers: ReadonlyArray<Pick<BrandOfferDetail, 'id' | 'conditions'>>
): {
  shared: string[]
  own: Record<string, string[]>
} {
  const cleaned = offers.map(o => ({ id: o.id, list: distinctConditions(o.conditions) }))
  if (cleaned.length < 2) {
    return { shared: [], own: Object.fromEntries(cleaned.map(o => [o.id, o.list])) }
  }
  const sets = cleaned.map(o => new Set(o.list.map(conditionKey)))
  const shared = cleaned[0]!.list.filter(text => sets.every(set => set.has(conditionKey(text))))
  const sharedKeys = new Set(shared.map(conditionKey))
  return {
    shared,
    own: Object.fromEntries(
      cleaned.map(o => [o.id, o.list.filter(text => !sharedKeys.has(conditionKey(text)))])
    ),
  }
}
