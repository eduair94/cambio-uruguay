import {
  CONTENEDOR_KIND_ICON,
  type ContenedorListing,
  contenedorKindLine,
  contenedorPlace,
  contenedorPriceLine,
  contenedorSeller,
  contenedorSpecs,
} from '~/utils/contenedores'
import { cardPriceOf, quickFacts, type QuickViewModel } from '~/utils/directoryQuickView'
import { EQUIPAR_CURRENCY_INFERRED_NOTE } from '~/utils/equiparProductos'
import type { ListingMark } from '~/utils/listingMarks'

/**
 * Un contenedor en la vista rápida (docs/app/MODO_REPASO.md). El directorio no tiene ficha propia: el
 * botón principal lleva al aviso original o a la página de la empresa, como el título de la tarjeta.
 */
export function contenedorQuickView(listing: ContenedorListing): QuickViewModel {
  const price = contenedorPriceLine(listing)
  const seller = contenedorSeller(listing)
  return {
    title: listing.title,
    subtitle: contenedorKindLine(listing),
    pictures: listing.image ? [listing.image] : [],
    price: price.main,
    cardPrice: cardPriceOf(listing),
    priceNote:
      [...price.notes, listing.currencyInferred && EQUIPAR_CURRENCY_INFERRED_NOTE]
        .filter(Boolean)
        .join(' · ') || null,
    facts: quickFacts([
      ['Lo que dice el aviso', contenedorSpecs(listing).join(' · ')],
      [
        'Terreno',
        listing.land === false
          ? 'El precio no lo incluye, según el aviso'
          : listing.sited &&
            'El aviso ubica la casa en un lugar y no dice si lo incluye: preguntalo',
      ],
      ['Dónde', contenedorPlace(listing)],
      ['Vende', seller],
    ]),
    detailTo: null,
    externalHref: listing.url,
    externalLabel: `Ver en ${seller}`,
    externalIcon: 'always',
    noPhotoIcon: CONTENEDOR_KIND_ICON[listing.kind],
    // Fotos de empresas y de Mercado Libre: se miran, no se descargan desde acá.
    downloadable: false,
  }
}

/** Lo que se guarda de un aviso al ocultarlo o guardarlo (utils/listingMarks.ts). */
export function contenedorListingMark(listing: ContenedorListing): Omit<ListingMark, 'at'> {
  return {
    key: listing.listingId,
    title: listing.title,
    price: contenedorPriceLine(listing).main,
    picture: listing.image,
    meta: contenedorKindLine(listing),
    href: listing.url,
  }
}
