import {
  CAR_PARTS_SOURCE_LABEL,
  carPartsCarLine,
  carPartsIcon,
  carPartsKindLine,
  carPartsPieceLabel,
  carPartsPlaceLine,
  carPartsPriceLine,
  carPartsSourceLine,
  carPartsSystemLabel,
  carPartsYearsLine,
  type CarPartPublicListing,
} from '~/utils/carPartsDirectory'
import { cardPriceOf, quickFacts, type QuickViewModel } from '~/utils/directoryQuickView'
import type { ListingMark } from '~/utils/listingMarks'

export const CAR_PARTS_FIT_NOTE = 'Confirmá con el vendedor que sirve para tu auto antes de pagar.'

/**
 * Un repuesto en la vista rápida (docs/app/MODO_REPASO.md). El directorio no tiene ficha propia: la
 * pieza se compra donde se publicó, así que el botón lleva al aviso original.
 */
export function carPartsQuickView(listing: CarPartPublicListing): QuickViewModel {
  const price = carPartsPriceLine(listing)
  const part = listing.kind === 'pieza'
  return {
    title: listing.title,
    subtitle: carPartsCarLine(listing),
    pictures: listing.image ? [listing.image] : [],
    price: price.main,
    cardPrice: cardPriceOf(listing),
    priceNote: price.pesos,
    facts: quickFacts([
      [
        'Pieza',
        part &&
          (listing.piece ? carPartsPieceLabel(listing.piece) : carPartsSystemLabel(listing.system)),
      ],
      ['Se vende', !part && 'Por partes o para repuestos'],
      ['Estado', part && (listing.condition === 'usado' ? 'Usado' : 'Nuevo')],
      ['Para', carPartsCarLine(listing)],
      ['Años', carPartsYearsLine(listing) || (part && 'El aviso no los declara')],
      ['Lado', carPartsPlaceLine(listing)],
      ['Número OEM', listing.oem],
      ['Dónde', listing.department],
      ['Vende', carPartsSourceLine(listing)],
      ['Antes de comprar', part && CAR_PARTS_FIT_NOTE],
    ]),
    detailTo: null,
    externalHref: listing.url,
    externalLabel: `Ver en ${CAR_PARTS_SOURCE_LABEL[listing.source]}`,
    externalIcon: 'always',
    noPhotoIcon: carPartsIcon(listing),
    downloadable: false,
  }
}

/** Lo que se guarda al ocultarlo o guardarlo: sin ficha propia, la fila lleva al aviso original. */
export function carPartsListingMark(listing: CarPartPublicListing): Omit<ListingMark, 'at'> {
  return {
    key: listing.listingId,
    title: listing.title,
    price: carPartsPriceLine(listing).main,
    picture: listing.image,
    meta: [carPartsKindLine(listing), listing.brand].join(' · '),
    href: listing.url,
  }
}
