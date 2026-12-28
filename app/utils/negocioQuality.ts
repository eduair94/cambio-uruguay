// Calidad y precio de un negocio de /negocios-uruguay: de qué hablan sus opiniones de Google Maps (las cuenta
// classes/negocios/opinions.ts), si cobra más o menos que los demás y el orden que junta las dos cosas.
import type { NegocioEntry, NegocioPrice, NegociosSnapshot, OpinionTopic } from './negocios'
import { placeScore } from './placeGoogle'
import { siteId } from './siteId'

/** Cómo se dice cada tema cuando la opinión es buena y cuando es mala. Las claves son las del job. */
export const OPINION_TOPICS: Readonly<
  Record<string, { label: string; good: string; bad: string }>
> = Object.freeze({
  precio: { label: 'El precio', good: 'Buen precio', bad: 'Precio caro' },
  dolor: { label: 'El dolor', good: 'Cuidan que no duela', bad: 'Les dolió' },
  resultado: { label: 'El resultado', good: 'Trabajo bien hecho', bad: 'Trabajo mal hecho' },
  explican: { label: 'Las explicaciones', good: 'Explican bien', bad: 'No explican' },
  rapidez: { label: 'La espera', good: 'Atienden en hora', bad: 'Hacen esperar' },
  trato: { label: 'El trato', good: 'Buen trato', bad: 'Mal trato' },
  variedad: { label: 'La variedad', good: 'Mucha variedad', bad: 'Poca variedad' },
})
const TOPIC_ORDER = Object.keys(OPINION_TOPICS)

/** Se leen cinco como mucho: dos que coinciden ya dicen algo, y una queja sola no se le carga a nadie. */
const AGREE = 2
/** Del precio hablan pocas: para decir algo bueno alcanza con una. */
const praiseMin = ({ key }: OpinionTopic): number => (key === 'precio' ? 1 : AGREE)

/** Lo que las opiniones destacan y aquello de lo que se quejan: claves de `OPINION_TOPICS`. */
export function opinionHighlights(entry: Pick<NegocioEntry, 'opinions'>): {
  praise: string[]
  complaints: string[]
} {
  const topics = (entry.opinions?.topics ?? [])
    .filter(({ key }) => key in OPINION_TOPICS)
    .sort((a, b) => TOPIC_ORDER.indexOf(a.key) - TOPIC_ORDER.indexOf(b.key))
  const keysOf = (wanted: (topic: OpinionTopic) => boolean) =>
    topics.filter(wanted).map(({ key }) => key)
  return {
    praise: keysOf(topic => topic.good > topic.bad && topic.good >= praiseMin(topic)),
    complaints: keysOf(({ good, bad }) => bad > good && bad >= AGREE),
  }
}

/** Con menos que éstos un precio no se compara con nada. */
export const PRICE_MIN = 3
/** Para decir que uno cobra más o menos que la mayoría hace falta que haya una mayoría. */
const LEVEL_MIN = 5
/** Una promoción o una etapa no se comparan con el precio del trabajo entero, ni una consulta gratis. */
export const isComparable = (price: Pick<NegocioPrice, 'kind' | 'amount'>): boolean =>
  price.amount > 0 && (price.kind === 'precio' || price.kind === 'desde')

type Compared = Pick<NegocioPrice, 'service' | 'treatment' | 'currency' | 'kind' | 'amount'>
/** Qué se compara con qué: el mismo tratamiento si se sabe cuál es, si no el mismo servicio. */
function comparedKey(price: Compared): string | null {
  const { service, treatment, currency, kind } = price
  // Cada plan cubre otra cosa.
  if (service === 'plan') return null
  // Lo que se paga por mes, sólo si se sabe qué es: un control de brackets.
  const monthly = kind === 'mensual' && !!treatment
  if (treatment === null || !(monthly || isComparable(price))) return null
  return `${treatment ?? service} ${currency}`
}
/** Las sucursales de una cadena publican los mismos precios: cuentan como uno. */
export const ownerOf = ({ website, placeId }: NegocioEntry) => (website ? siteId(website) : placeId)

const published = new WeakMap<NegociosSnapshot, Map<string, number[]>>()
/** De menor a mayor, lo más bajo que publica cada uno de lo mismo. */
function publishedPrices(snapshot: NegociosSnapshot): Map<string, number[]> {
  const known = published.get(snapshot)
  if (known) return known
  const lowest = new Map<string, Map<string, number>>()
  for (const entry of snapshot.entries)
    for (const price of entry.prices) {
      const key = comparedKey(price)
      if (!key) continue
      const owners = lowest.get(key) ?? new Map<string, number>()
      const owner = ownerOf(entry)
      owners.set(owner, Math.min(price.amount, owners.get(owner) ?? Infinity))
      lowest.set(key, owners)
    }
  const sorted = new Map(
    [...lowest].map(([key, owners]) => [key, [...owners.values()].sort((a, b) => a - b)] as const)
  )
  published.set(snapshot, sorted)
  return sorted
}

export interface PriceRange {
  low: number
  high: number
  /** Cuántos lo publican, con éste. */
  total: number
}
/** Entre cuánto y cuánto publican todos lo mismo; null si no alcanza para comparar. */
export function priceRange(snapshot: NegociosSnapshot, price: Compared): PriceRange | null {
  const amounts = publishedPrices(snapshot).get(comparedKey(price) ?? '') ?? []
  return amounts.length < PRICE_MIN
    ? null
    : { low: amounts[0]!, high: amounts.at(-1)!, total: amounts.length }
}

const median = (sorted: readonly number[]) => {
  const middle = sorted.length >> 1
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2
}
export type PriceLevel = 'bajo' | 'medio' | 'alto'
/** Cuánto se tiene que apartar del precio del medio para decir que cobra más o menos. */
const FAR = 0.15
/**
 * Contra lo que publican los demás, tratamiento por tratamiento; null si nada suyo se puede comparar. Donde
 * no se sabe el tratamiento no se dice: dos trabajos distintos del mismo servicio no son comparables.
 * `of` nombra los tratamientos que lo sostienen: que cobre menos la limpieza no dice nada del implante.
 */
export function priceLevel(
  snapshot: NegociosSnapshot,
  entry: NegocioEntry
): { level: PriceLevel; of: string[] } | null {
  const own = new Map<string, NegocioPrice>()
  for (const price of entry.prices) {
    const key = price.treatment ? comparedKey(price) : null
    if (key && price.amount < (own.get(key)?.amount ?? Infinity)) own.set(key, price)
  }
  const ratios = [...own].flatMap(([key, { amount, label }]) => {
    const amounts = publishedPrices(snapshot).get(key)!
    return amounts.length < LEVEL_MIN ? [] : [{ label, ratio: amount / median(amounts) }]
  })
  if (!ratios.length) return null
  const levelOf = (ratio: number): PriceLevel =>
    ratio <= 1 - FAR ? 'bajo' : ratio >= 1 + FAR ? 'alto' : 'medio'
  const logs = ratios.reduce((sum, { ratio }) => sum + Math.log(ratio), 0)
  const level = levelOf(Math.exp(logs / ratios.length))
  return {
    level,
    of: ratios.filter(({ ratio }) => levelOf(ratio) === level).map(({ label }) => label),
  }
}

/**
 * «Calidad y precio»: el puntaje de Google, corrido un poco por lo que cobra y por lo que las opiniones dicen
 * del precio. La diferencia entre un 4,8 y un 5 pesa parecido a cobrar menos que los demás.
 */
const LEVEL_WEIGHT: Readonly<Record<PriceLevel, number>> = { bajo: 0.15, medio: 0, alto: -0.15 }
/** Por cada opinión que habla del precio, hasta dos. Una queja sola no baja a nadie. */
const OPINION_WEIGHT = 0.05
export function valueScore(snapshot: NegociosSnapshot, entry: NegocioEntry): number {
  const quality = placeScore(entry.rating, entry.reviews)
  // Sin una sola opinión no hay calidad que comparar, por barato que sea.
  if (!quality) return 0
  const level = priceLevel(snapshot, entry)?.level
  const said = entry.opinions?.topics.find(({ key }) => key === 'precio')
  const least = said && said.bad >= AGREE ? -2 : 0
  const balance = said ? Math.max(least, Math.min(2, said.good - said.bad)) : 0
  return quality + (level ? LEVEL_WEIGHT[level] : 0) + balance * OPINION_WEIGHT
}
