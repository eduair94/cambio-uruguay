import type { ComparablesSource } from './listingComparables'
import type { CardPrice } from './sellerText'

/** Lo que muestra la vista rápida de un aviso (components/directory/QuickView.vue). */
export interface QuickViewFact {
  label: string
  value: string
}

/** Lo que el propio aviso declara o lo que nosotros dedujimos, debajo del precio. */
export interface QuickViewNotice {
  type: 'warning' | 'info'
  text: string
}

/**
 * Un aviso tal como lo pinta la vista rápida: lo que cada catálogo arma con sus datos y lo que
 * `DirectoryReviewQuickView` le pasa a la cáscara (components/directory/QuickView.vue). La
 * posición, el repaso y la navegación no van acá: son de la lista.
 */
export interface QuickViewModel {
  /** Qué se recorre, si no son avisos: «Negocio 3 de 40». */
  noun?: 'listing' | 'model' | 'business'
  title: string
  subtitle?: string
  pictures: readonly string[]
  credits?: readonly (string | null | undefined)[]
  pictureTotal?: number | null
  price: string
  /** El precio en número: contra él se compara el que escribe el vendedor (avisos de Facebook). */
  cardPrice?: CardPrice | null
  priceLabel?: string
  priceNote?: string | null
  compare?: string | null
  compareIcon?: string
  /** Los avisos con los que compara la línea de arriba, para verlos desde ella. */
  comparables?: ComparablesSource | null
  notices?: readonly QuickViewNotice[]
  facts: readonly QuickViewFact[]
  /** La ficha propia; sin ella (un catálogo que sólo enlaza al origen) manda el aviso original. */
  detailTo?: string | null
  externalHref?: string | null
  externalLabel?: string
  externalIcon?: 'never' | 'compact' | 'always'
  externalRel?: string
  noPhotoIcon?: string
  noPhotoLabel?: string
  downloadable?: boolean
  downloadName?: string
}

/**
 * El precio de la tarjeta en número, para comparar con el que escribe el vendedor en su texto
 * (utils/sellerText.ts). Null si la moneda no es pesos ni dólares o el precio no es un número.
 */
export function cardPriceOf(row: {
  price?: number | null
  currency?: string | null
}): CardPrice | null {
  const amount = row.price
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) return null
  return row.currency === 'UYU' || row.currency === 'USD'
    ? { amount, currency: row.currency }
    : null
}

/** Un dato que puede faltar: sólo entra a la lista de datos si tiene valor. */
export function quickFacts(
  entries: readonly (readonly [label: string, value: string | number | null | undefined | false])[]
): QuickViewFact[] {
  return entries.flatMap(([label, value]) =>
    value === null || value === undefined || value === false || value === ''
      ? []
      : [{ label, value: String(value) }]
  )
}
