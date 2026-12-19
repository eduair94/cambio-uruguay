import {
  CORTACESPED_KIND_ICON,
  CORTACESPED_KIND_LABEL,
  cortacespedPriceLine,
  cortacespedSourceLine,
  cortacespedSpecChips,
  type CortacespedPublicListing,
} from '~/utils/cortacesped'
import { cardPriceOf, quickFacts, type QuickViewModel } from '~/utils/directoryQuickView'
import { EQUIPAR_CURRENCY_INFERRED_NOTE } from '~/utils/equiparProductos'
import type { ListingMark } from '~/utils/listingMarks'

/**
 * Una cortadora en la vista rápida de /cortadoras-de-cesped-uruguay (docs/app/MODO_REPASO.md). El
 * directorio no tiene ficha propia: la máquina se compra donde se publicó, así que el botón
 * principal lleva al aviso original, como el título de la tarjeta. La página es sólo en español.
 */
export function cortacespedQuickView(listing: CortacespedPublicListing): QuickViewModel {
  const price = cortacespedPriceLine(listing)
  const source = cortacespedSourceLine(listing)
  return {
    title: listing.title,
    subtitle: listing.variantLabel || '',
    pictures: listing.image ? [listing.image] : [],
    price: price.main,
    cardPrice: cardPriceOf(listing),
    priceNote: cortacespedPriceNote(listing, price),
    facts: quickFacts([
      ['Tipo', CORTACESPED_KIND_LABEL[listing.kind] ?? listing.kind],
      ['Marca', listing.brand],
      ['Estado', listing.condition === 'used' ? 'Usada' : 'Nueva'],
      ['Lo que dice el aviso', cortacespedSpecChips(listing).join(' · ')],
      ['Envío', listing.freeShipping && 'Gratis'],
      ['Dónde', listing.department || listing.location],
      ['Vende', source],
    ]),
    detailTo: null,
    externalHref: listing.url,
    externalLabel: `Ver en ${source}`,
    externalIcon: 'always',
    noPhotoIcon: CORTACESPED_KIND_ICON[listing.kind] ?? 'mdi-mower',
    // Fotos de tiendas y de Mercado Libre: se miran, no se descargan desde acá.
    downloadable: false,
  }
}

function cortacespedPriceNote(
  listing: CortacespedPublicListing,
  price: ReturnType<typeof cortacespedPriceLine>
): string | null {
  const parts = [price.usd, listing.currencyInferred ? EQUIPAR_CURRENCY_INFERRED_NOTE : null]
  if (price.before)
    parts.push(
      `Antes ${price.before}${listing.discountPct ? ` · ${listing.discountPct} % menos` : ''}`
    )
  return parts.filter(Boolean).join(' · ') || null
}

/**
 * Lo que se guarda de un aviso al ocultarlo o guardarlo (utils/listingMarks.ts). Sin ficha propia,
 * la fila guardada lleva al aviso original.
 */
export function cortacespedListingMark(listing: CortacespedPublicListing): Omit<ListingMark, 'at'> {
  return {
    key: listing.listingId,
    title: listing.title,
    price: cortacespedPriceLine(listing).main,
    picture: listing.image,
    meta: [CORTACESPED_KIND_LABEL[listing.kind], listing.brand].filter(Boolean).join(' · '),
    href: listing.url,
  }
}
