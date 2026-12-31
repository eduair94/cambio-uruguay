import { quickFacts, type QuickViewModel } from '~/utils/directoryQuickView'
import type { PropertyPhotoRef } from '~/utils/photoViewer'
import { propertyCardPlace } from '~/utils/propertyCard'
import {
  propertySaleMoney,
  type PropertySaleAreaBasis,
  type PropertySaleSummary,
} from '~/utils/propertySales'
import { propertySaleRentSummaries } from '~/utils/propertySaleRentText'
import { presaleTexts } from '~/utils/presale'
import { rentalDealTexts } from '~/utils/rentalDealText'
import { propertySaleSourceName } from '~/utils/propertySalesMessages'

/** El `t` de la página con `propertySalesMessages`, con plural como el de vue-i18n. */
export type PropertySaleTranslate = (
  key: string,
  values?: Record<string, unknown>,
  plural?: number
) => string

export interface PropertySaleQuickViewContext {
  t: PropertySaleTranslate
  locale: string
  /** La superficie con que se compara en la lista: la del precio por m². */
  areaBasis: PropertySaleAreaBasis
  /** Las fotos: la portada de la lista y, cuando llega, la galería de la ficha. */
  photos: readonly PropertyPhotoRef[]
  /** La ficha, ya con el prefijo del idioma. */
  detailTo: string
}

/**
 * Un aviso de venta en la vista rápida de /venta-viviendas-uruguay (docs/app/MODO_REPASO.md). Lo
 * mismo que dice la tarjeta, con nombre en cada dato: precio pedido y por m² de la superficie
 * elegida, gastos comunes, dormitorios, baños, garaje y superficie. Las condiciones que obligan a
 * mirar dos veces el precio (ocupada, reforma, proyecto) van arriba, como en la tarjeta: nunca se
 * esconden. Cierra con el alquiler estimado, el de todo el año y el de temporada cuando los hay,
 * con las mismas palabras que la tarjeta. Descripción, equipamiento y mapa quedan en la ficha.
 */
export function propertySaleQuickView(
  property: PropertySaleSummary,
  { t, locale, areaBasis, photos, detailTo }: PropertySaleQuickViewContext
): QuickViewModel {
  const money = (amount: number, currency: PropertySaleSummary['price']['currency']) =>
    propertySaleMoney(amount, currency, locale)
  const area = property.areas[areaBasis]
  const { bedrooms, bathrooms } = property
  const rentalDeal = rentalDealTexts(property.rentability, property, t, locale)
  const presale = presaleTexts(property.presale, t, locale)
  return {
    title: property.title,
    subtitle: propertyCardPlace(property.neighborhood, property.locality || property.department),
    pictures: photos.map(photo => photo.url),
    credits: photos.map(photo => t('photoCredit', { source: photo.sourceName })),
    price: money(property.price.amount, property.price.currency),
    priceLabel: t('price'),
    priceNote: area
      ? t('perArea', {
          price: money(property.price.amount / area, property.price.currency),
          basis: t(areaBasis),
        })
      : null,
    notices: [
      ...(property.currencyInferred
        ? [{ type: 'info' as const, text: t('currencyInferred') }]
        : []),
      ...(rentalDeal ? [{ type: 'info' as const, text: rentalDeal.line }] : []),
      ...property.conditions.map(id => ({ type: 'warning' as const, text: t(id) })),
      ...(presale
        ? [
            {
              type: 'info' as const,
              text: [
                presale.gapLabel && `${presale.gap} ${presale.gapLabel}.`,
                presale.total,
                presale.rent,
              ]
                .filter(Boolean)
                .join(' '),
            },
          ]
        : []),
      ...(presale?.far
        ? [{ type: 'warning' as const, text: `${t('presaleFar')}. ${t('presaleFarNote')}` }]
        : []),
      ...(rentalDeal?.warnings ?? [])
        .filter(({ id }) => !(property.conditions as readonly string[]).includes(id))
        .map(({ text, note }) => ({ type: 'warning' as const, text: `${text}. ${note}` })),
    ],
    facts: quickFacts([
      [t('type'), t(property.propertyType)],
      [
        t('bedrooms'),
        bedrooms === 0 ? t('studio') : bedrooms && t('bedroomCount', { n: bedrooms }, bedrooms),
      ],
      [t('bathrooms'), bathrooms ? t('bathroomCount', { n: bathrooms }, bathrooms) : null],
      [t('parkingSpaces'), property.parkingSpaces],
      [t('area'), area ? `${area} m² · ${t(areaBasis)}` : t('areaUnknown')],
      [
        t('expenses'),
        property.expenses
          ? money(property.expenses.amount, property.expenses.currency)
          : t('unknown'),
      ],
      [
        t('seller'),
        [property.sellerName, property.ownerDirect?.declared && t('owner')]
          .filter(Boolean)
          .join(' · '),
      ],
      [t('source'), propertySaleSourceName(property.source)],
      ...propertySaleRentSummaries(property.rentability, t, locale).map(
        rent => [rent.label, rent.summary] as [string, string | null]
      ),
    ]),
    detailTo,
    externalHref: property.url || null,
    externalLabel: t('original'),
    externalRel: 'noopener noreferrer nofollow',
    externalIcon: 'always',
    noPhotoIcon: 'mdi-home-outline',
    noPhotoLabel: t('noPhoto'),
    // Las fotos son del portal que publicó el aviso: se ven, no se descargan.
    downloadable: false,
  }
}
