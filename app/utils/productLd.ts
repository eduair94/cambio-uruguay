/**
 * El `Product` del JSON-LD de los directorios de precios, con lo que Google exige para aceptarlo.
 *
 * Search Console marcaba inválidas 469 fichas de motos sin banda de precio («Debe especificarse
 * offers, review o aggregateRating») y 28 listados de equipar con un aviso sin foto («Falta el campo
 * image»), leído el 22/12/2026. Un `Product` incompleto no da resultado enriquecido y suma errores,
 * así que cuando falta el dato no se publica: la página conserva sus migas y su contenido.
 */

export interface ProductLdRange {
  low: number
  high: number
  count: number
}

/** Un modelo con su banda de precios de terceros. `null` sin banda: no hay oferta que declarar. */
export function modelProductLd(input: {
  name: string
  brand: string
  url: string
  currency: 'USD' | 'UYU'
  range: ProductLdRange | null
  category?: string
  image?: string | null
}): Record<string, unknown> | null {
  const { range } = input
  if (!range || !(range.low > 0) || !(range.high >= range.low) || !(range.count > 0)) return null
  return {
    '@type': 'Product',
    name: input.name,
    ...(input.category ? { category: input.category } : {}),
    ...(input.image ? { image: input.image } : {}),
    url: input.url,
    brand: { '@type': 'Brand', name: input.brand },
    // `AggregateOffer` y no `Offer`: es una banda sobre avisos de terceros, no una venta nuestra.
    // Sin `aggregateRating`: el sitio no mide reseñas y no declara una que no existe.
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: input.currency,
      lowPrice: Math.round(range.low),
      highPrice: Math.round(range.high),
      offerCount: range.count,
      url: input.url,
    },
  }
}

/** Un `Offer` suelto lleva foto obligatoria (ficha de comerciante): sólo los avisos que la tienen. */
export const withProductImage = <T extends { image?: string | null }>(
  rows: readonly T[]
): Array<T & { image: string }> =>
  rows.filter((row): row is T & { image: string } => Boolean(row.image))
