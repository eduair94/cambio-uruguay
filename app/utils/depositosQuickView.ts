import {
  DEPOSITO_ICON,
  DEPOSITO_SOURCE_LABEL,
  type DepositoListing,
  depositoDate,
  depositoKindLine,
  depositoPlace,
  depositoPriceLine,
  depositoSeller,
  depositoSpecs,
} from '~/utils/depositos'
import { cardPriceOf, quickFacts, type QuickViewModel } from '~/utils/directoryQuickView'
import type { ListingMark } from '~/utils/listingMarks'

/**
 * Un depósito en la vista rápida (docs/app/MODO_REPASO.md). El directorio no tiene ficha propia: el
 * botón principal lleva al aviso original.
 */
export function depositoQuickView(listing: DepositoListing): QuickViewModel {
  const price = depositoPriceLine(listing)
  return {
    title: listing.title,
    subtitle: depositoKindLine(listing),
    pictures: listing.images,
    price: price.main,
    cardPrice: cardPriceOf(listing),
    priceNote: price.notes.join(' · ') || null,
    facts: quickFacts([
      ['Lo que dice el aviso', depositoSpecs(listing).join(' · ')],
      ['Dónde', depositoPlace(listing)],
      ['Descripción', listing.description],
      ['Publica', depositoSeller(listing)],
      [
        'También está en',
        listing.others.map(({ source }) => DEPOSITO_SOURCE_LABEL[source]).join(', '),
      ],
      ['Publicado', depositoDate(listing.publishedAt)],
    ]),
    detailTo: null,
    externalHref: listing.url,
    externalLabel: `Ver en ${DEPOSITO_SOURCE_LABEL[listing.source]}`,
    externalIcon: 'always',
    noPhotoIcon: DEPOSITO_ICON,
    downloadable: false,
  }
}

/** Lo que se guarda de un aviso al ocultarlo o guardarlo (utils/listingMarks.ts). */
export function depositoListingMark(listing: DepositoListing): Omit<ListingMark, 'at'> {
  return {
    key: listing.listingId,
    title: listing.title,
    price: depositoPriceLine(listing).main,
    picture: listing.image,
    meta: [depositoKindLine(listing), depositoPlace(listing)].filter(Boolean).join(' · '),
    href: listing.url,
  }
}
