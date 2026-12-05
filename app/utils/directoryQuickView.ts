/** Lo que muestra la vista rápida de un aviso (components/directory/QuickView.vue). */
export interface QuickViewFact {
  label: string
  value: string
}

/** Lo que el propio aviso declara o lo que nosotros dedujimos, arriba del precio. */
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
  title: string
  subtitle?: string
  pictures: readonly string[]
  credits?: readonly (string | null | undefined)[]
  pictureTotal?: number | null
  price: string
  priceLabel?: string
  priceNote?: string | null
  compare?: string | null
  compareIcon?: string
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
