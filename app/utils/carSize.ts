import type {
  PublicCarBodyType,
  PublicCarDimensions,
  PublicCarSize,
  PublicCarSizeType,
} from './carsPublic'

/**
 * El tamaño de un auto, dicho en palabras. La regla —el largo contra los autos de su mismo tipo— y
 * de dónde salen los cortes están en classes/autos/size.ts; `CAR_SIZE_BOUNDS` es su espejo
 * (tests/unit/carSize.test.ts compara las dos copias).
 */
export const CAR_SIZES: readonly PublicCarSizeType[] = [
  'mini',
  'chico',
  'mediano',
  'grande',
  'muy_grande',
]
export const CAR_SIZE_LABELS: Record<PublicCarSizeType, string> = {
  mini: 'Muy chico',
  chico: 'Chico',
  mediano: 'Mediano',
  grande: 'Grande',
  muy_grande: 'Muy grande',
}

type Bounds = readonly [number, number, number, number]
const CAR: Bounds = [3690, 4200, 4600, 4900]
const SEDAN: Bounds = [3690, 4400, 4700, 4950]
const SUV: Bounds = [3690, 4360, 4650, 4900]
const PICKUP: Bounds = [0, 4600, 5100, 5500]
const VAN: Bounds = [0, 4500, 4900, 5500]
export const CAR_SIZE_BOUNDS: Record<PublicCarBodyType, Bounds> = {
  hatchback: CAR,
  rural: CAR,
  coupe: CAR,
  cabriolet: CAR,
  monovolumen: CAR,
  sedan: SEDAN,
  suv: SUV,
  pickup: PICKUP,
  furgon: VAN,
}

const PLURALS: Record<PublicCarBodyType, string> = {
  hatchback: 'los hatchback',
  rural: 'los familiares',
  coupe: 'las coupé',
  cabriolet: 'los cabriolet',
  monovolumen: 'los monovolúmenes',
  sedan: 'los sedanes',
  suv: 'los SUV',
  pickup: 'las pick-ups',
  furgon: 'los furgones',
}

/** Cómo se llama ese tamaño en las fichas y en las notas de prensa. */
const SEGMENTS: Record<PublicCarSizeType, string> = {
  mini: 'segmento A',
  chico: 'segmento B',
  mediano: 'segmento C',
  grande: 'segmento D',
  muy_grande: 'segmentos E y F',
}
const PICKUP_CLASSES: Partial<Record<PublicCarSizeType, string>> = {
  chico: 'pick-up compacta',
  mediano: 'pick-up intermedia',
  grande: 'pick-up mediana',
  muy_grande: 'pick-up grande',
}

/** "Mediano" si lo dice el aviso; "≈ Mediano" si sale de los demás avisos o de la referencia. */
export const formatCarSize = (size: PublicCarSize | null | undefined): string | null =>
  size ? `${size.basis === 'advert' ? '' : '≈ '}${CAR_SIZE_LABELS[size.type]}` : null

const metres = (mm: number): string =>
  (mm / 1000).toLocaleString('es-UY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function lengthRange(type: PublicCarSizeType, bounds: Bounds): string {
  const index = CAR_SIZES.indexOf(type)
  const from = index ? bounds[index - 1]! : 0
  const to = bounds[index]
  if (!from) return `menos de ${metres(to!)} m`
  return to ? `de ${metres(from)} a ${metres(to)} m` : `${metres(from)} m o más`
}

/**
 * "Tamaño mediano entre los SUV: de 4,36 a 4,65 m de largo, lo que se conoce como segmento C."
 * Sin carrocería no hay con quién compararlo y se dice sólo el segmento.
 */
export function carSizeNote(
  size: Pick<PublicCarSize, 'type'> | null | undefined,
  body: PublicCarBodyType | null | undefined
): string | null {
  if (!size) return null
  const label = CAR_SIZE_LABELS[size.type].toLowerCase()
  if (!body) return `Tamaño ${label}, lo que se conoce como ${SEGMENTS[size.type]}.`
  const known = body === 'pickup' ? PICKUP_CLASSES[size.type] : SEGMENTS[size.type]
  const range = `Tamaño ${label} entre ${PLURALS[body]}: ${lengthRange(size.type, CAR_SIZE_BOUNDS[body])} de largo`
  return known && body !== 'furgon' ? `${range}, lo que se conoce como ${known}.` : `${range}.`
}

/** La dirección del artículo del que salió una medida de referencia. */
export const carReferenceUrl = (
  dimensions: Pick<PublicCarDimensions, 'article'> | null | undefined
): string | null =>
  dimensions?.article
    ? `https://en.wikipedia.org/wiki/${encodeURIComponent(dimensions.article.replace(/ /g, '_'))}`
    : null
