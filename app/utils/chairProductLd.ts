import type { ChairCatalogProduct } from '~/utils/chairCatalog'

/**
 * El `Product` del JSON-LD de la ficha de una silla (`/sillas-escritorio-uruguay/<slug>`).
 *
 * Sin `aggregateRating` ni `review`, a propósito: las estrellas de una silla son un compuesto de
 * compradores de Mercado Libre y de menciones en Reddit, no de lectores de este sitio, y la guía
 * de fragmentos de reseña de Google prohíbe agregar calificaciones de otros sitios ("Don't
 * aggregate reviews or ratings from other websites") — declararlas expone a una acción manual. La
 * nota visible se queda en la página, con sus fuentes nombradas al lado.
 *
 * Y sin precio no hay `Product`: Google exige al menos uno de `offers`, `review` o
 * `aggregateRating`, y quitada la calificación sólo queda la oferta. Una silla sin precio publica
 * sólo el rastro de migas.
 */
export function chairProductJsonLd(
  product: ChairCatalogProduct,
  url: string
): Record<string, unknown> | null {
  if (!product.price) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    brand: product.brand ? { '@type': 'Brand', name: product.brand } : undefined,
    model: product.model || undefined,
    image: product.images.map(image => image.url).slice(0, 4),
    description: product.verdict || undefined,
    url,
    offers: {
      '@type': 'AggregateOffer',
      priceCurrency: 'UYU',
      lowPrice: product.price.min,
      highPrice: product.price.max,
      offerCount: product.offers.length,
      availability: 'https://schema.org/InStock',
    },
  }
}

interface ChairBoardRow {
  name: string
  tier: string
  brand?: string | null
  summary?: string
  generalReview?: { verdict?: string } | null
  offers?: ReadonlyArray<{
    title: string
    seller: string
    price: number
    currency: string
    url: string
    condition?: string
  }>
}

const OFFER_CONDITION: Readonly<Record<string, string>> = Object.freeze({
  new: 'https://schema.org/NewCondition',
  refurbished: 'https://schema.org/RefurbishedCondition',
  used: 'https://schema.org/UsedCondition',
})

/**
 * Un renglón del ranking (`/sillas-escritorio-uruguay`) en su `ItemList`.
 *
 * La misma regla de arriba: sin ofertas no hay `Product`. El ranking sale de opiniones y muchas
 * sillas no tienen un aviso hoy; publicadas con `offers: []`, Search Console las contaba como 200
 * productos inválidos (22/12/2026). El renglón queda igual en la lista, con su nombre y su ancla.
 */
export function chairBoardItemLd(
  chair: ChairBoardRow,
  at: { position: number; url: string; image?: string }
): Record<string, unknown> {
  const row = {
    '@type': 'ListItem',
    position: at.position,
    name: `${chair.name} — Tier ${chair.tier}`,
    url: at.url,
  }
  if (!chair.offers?.length) return row
  return {
    ...row,
    item: {
      '@type': 'Product',
      name: chair.name,
      brand: chair.brand ? { '@type': 'Brand', name: chair.brand } : undefined,
      image: at.image,
      description: chair.generalReview?.verdict || chair.summary,
      url: at.url,
      offers: chair.offers.map(offer => ({
        '@type': 'Offer',
        name: offer.title,
        seller: { '@type': 'Organization', name: offer.seller },
        price: offer.price,
        priceCurrency: offer.currency,
        url: offer.url,
        itemCondition: offer.condition ? OFFER_CONDITION[offer.condition] : undefined,
      })),
    },
  }
}
