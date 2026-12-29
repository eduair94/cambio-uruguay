import { cardPriceOf, quickFacts, type QuickViewModel } from '~/utils/directoryQuickView'
import { EQUIPAR_CURRENCY_INFERRED_NOTE } from '~/utils/equiparProductos'
import type { ListingMark } from '~/utils/listingMarks'
import {
  TECNOLOGIA_PAGES,
  tecnologiaConditionLabel,
  tecnologiaPriceLine,
  tecnologiaSourceLine,
  tecnologiaSpecChips,
  type TecnologiaPublicListing,
} from '~/utils/tecnologia'

/**
 * An advert of the technology directories in the quick view (docs/app/MODO_REPASO.md). It has no page
 * here: the main button goes to the original advert, like the title of its card.
 */
export function tecnologiaQuickView(listing: TecnologiaPublicListing): QuickViewModel {
  const price = tecnologiaPriceLine(listing)
  const source = tecnologiaSourceLine(listing)
  return {
    title: listing.title,
    subtitle: listing.modelLabel || listing.variantLabel,
    pictures: listing.image ? [listing.image] : [],
    price: price.main,
    cardPrice: cardPriceOf(listing),
    priceNote:
      [
        price.pesos,
        listing.currencyInferred ? EQUIPAR_CURRENCY_INFERRED_NOTE : null,
        price.before &&
          `Antes ${price.before}${listing.discountPct ? ` · ${listing.discountPct} % menos` : ''}`,
      ]
        .filter(Boolean)
        .join(' · ') || null,
    facts: quickFacts([
      [TECNOLOGIA_PAGES[listing.category].variantLabel, listing.variantLabel],
      ['Modelo', listing.modelLabel],
      ['Marca', listing.brand],
      ['Estado', tecnologiaConditionLabel(listing)],
      ['Lo que dice el aviso', tecnologiaSpecChips(listing).join(' · ')],
      ['Envío', listing.freeShipping && 'Gratis'],
      ['Dónde', listing.department || listing.location],
      ['Vende', source],
    ]),
    detailTo: null,
    externalHref: listing.url,
    externalLabel: `Ver en ${source}`,
    externalIcon: 'always',
    noPhotoIcon: TECNOLOGIA_PAGES[listing.category].icon,
    // Photos of shops and marketplaces: to look at, not to download from here.
    downloadable: false,
  }
}

/** What is kept of an advert when the reader hides or saves it (utils/listingMarks.ts). */
export const tecnologiaListingMark = (
  listing: TecnologiaPublicListing
): Omit<ListingMark, 'at'> => ({
  key: listing.listingId,
  title: listing.title,
  price: tecnologiaPriceLine(listing).main,
  picture: listing.image,
  meta: [listing.modelLabel || listing.variantLabel, tecnologiaConditionLabel(listing)]
    .filter(Boolean)
    .join(' · '),
  href: listing.url,
})
