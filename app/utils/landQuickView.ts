import { quickFacts, type QuickViewModel, type QuickViewNotice } from './directoryQuickView'
import { landPath, landSourceName, type LandCard, type LandListing } from './land'
import {
  LAND_REASON_TEXT,
  landCompareLine,
  landFactsLine,
  landFeatureLabels,
  landKindLabel,
  landNumber as formatNumber,
  landPlace,
  landPriceNotes,
  landPriceText,
  landSoilText,
  landSurface,
  landWarnings,
} from './landText'
import type { ListingMark } from './listingMarks'
import type { PropertyPhotoRef } from './photoViewer'

const MAX_PHOTOS = 24

/** The photos of an advert for the viewer: the cover a list carries, or the whole gallery. */
export function landPhotoRefs(land: LandCard | LandListing): PropertyPhotoRef[] {
  const urls = [land.image, ...('images' in land ? land.images : (land.pictures ?? []))]
  return [...new Set(urls.filter(url => typeof url === 'string' && url !== ''))]
    .slice(0, MAX_PHOTOS)
    .map(url => ({ url: url!, sourceName: landSourceName(land.source), sourceUrl: land.url }))
}

/** What the comparison, the finished houses and the census say, one line each. */
function readings(card: LandCard): Array<[string, string]> {
  const { rent, growth } = card
  return quickFacts([
    [
      'Para construir',
      rent &&
        rent.roomUsdM2 > 0 &&
        `Quedan US$ ${formatNumber(rent.roomUsdM2)} por m² construido hasta lo que piden por una casa terminada de ${formatNumber(rent.bedrooms)} dormitorios`,
    ],
    [
      'Alquiler por año',
      rent?.annual &&
        `US$ ${formatNumber(rent.annual.rentUsd)} por mes piden por una casa así en la zona`,
    ],
    [
      'Alquiler en enero',
      rent?.january && `US$ ${formatNumber(rent.january.usd)} piden por el mes`,
    ],
    [
      'Viviendas en la zona',
      growth?.own &&
        growth.dwellings2011 !== null &&
        growth.dwellings2023 !== null &&
        `De ${formatNumber(growth.dwellings2011)} en 2011 a ${formatNumber(growth.dwellings2023)} en 2023`,
    ],
  ]).map(({ label, value }) => [label, value])
}

/**
 * A land advert in the quick view (docs/app/MODO_REPASO.md): what the card says, with a name for each
 * figure, and why it stands out. The description, the map and the similar adverts are on its page.
 */
export function landQuickView(
  card: LandCard,
  { photos, detailTo }: { photos: readonly PropertyPhotoRef[]; detailTo: string }
): QuickViewModel {
  const { note, unit } = landPriceNotes(card)
  const notices: QuickViewNotice[] = [
    ...landWarnings(card).map(({ text, note, tone }) => ({
      type: tone === 'warn' ? ('warning' as const) : ('info' as const),
      text: note ?? text,
    })),
    ...(card.opportunity?.reasons ?? [])
      .filter(reason => reason !== 'price')
      .map(reason => ({ type: 'info' as const, text: LAND_REASON_TEXT[reason].note })),
  ]
  return {
    title: card.title,
    subtitle: landPlace(card),
    pictures: photos.map(({ url }) => url),
    credits: photos.map(({ sourceName }) => `Foto: ${sourceName}`),
    pictureTotal: Math.max(card.photos, photos.length),
    price: landPriceText(card.price).main,
    priceNote: unit || note || null,
    compare: landCompareLine(card) || null,
    compareIcon: (card.compare?.gapPct ?? 0) >= 0 ? 'mdi-trending-down' : 'mdi-trending-up',
    notices,
    facts: quickFacts([
      ['Precio publicado', unit && note],
      ['Tipo', landKindLabel(card.kind)],
      ['Superficie', card.area ? landSurface(card.area.m2) : 'El aviso no la aclara'],
      ['Frente', card.facts.frontM && `${formatNumber(card.facts.frontM, 1)} m`],
      // One row each: a list joined in one text would be a sentence nobody has translated.
      ...landFeatureLabels(card).map((label): [string, string] => [label, 'Lo dice el aviso']),
      ['Suelo', landSoilText(card)],
      ...readings(card),
      ['Vende', card.sellerName],
      ['Publicado en', landSourceName(card.source)],
    ]),
    detailTo,
    externalHref: card.url || null,
    externalLabel: 'Ver aviso original',
    externalRel: 'noopener noreferrer nofollow',
    externalIcon: 'always',
    noPhotoIcon: 'mdi-terrain',
    noPhotoLabel: 'Sin fotos',
    // The photos belong to the portal that published them.
    downloadable: false,
  }
}

/** What a saved or hidden advert keeps to be drawn again without asking for it. */
export const landListingMark = (card: LandCard): Omit<ListingMark, 'at'> => ({
  key: card.key,
  title: card.title,
  price: landPriceText(card.price).main,
  picture: card.image,
  meta: [landFactsLine(card), landPlace(card)].filter(Boolean).join(' · '),
})
export const landMarkPath = (key: string): string => landPath(key)
