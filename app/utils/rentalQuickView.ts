/**
 * Lo que la vista rápida de un alquiler (components/rentals/QuickView.vue) pinta al instante: todo
 * sale del aviso tal como ya vino con la lista (`RentalListItem`), sin pedir nada. Lo único que se
 * pide aparte son las fotos que la lista no mandó (`rentalQuickViewNeedsGallery`).
 *
 * Las reglas son las de la tarjeta (components/rentals/ListingCard.vue): manda el aviso que cumple
 * los filtros, el precio grande es el total mensual sólo si el aviso publica los gastos comunes, y
 * lo que el aviso no dice no aparece (nunca «sin garaje» ni «no admite mascotas»).
 *
 * Sólo lo importa la vista rápida, que se carga aparte: un módulo que además importara la página
 * quedaría dentro del chunk de la página y le sacaría su entrada del manifiesto
 * (modules/catalogue-prefetch/README.md, «A chunk without a facade»).
 */
import { closedFacts } from './closedQuickView'
import { closedLinkWorks } from './closedScope'
import type { QuickViewFact, QuickViewNotice } from './directoryQuickView'
import { rentalDisplayTitle, rentalDisplayZone } from './rentalDisplayPlace'
import { portalPriceGap, rentalListedFor } from './rentalPortals'
import {
  rentalMoney,
  rentalNumber,
  rentalRate,
  rentalReadingDate,
  rentalTight,
  rentalTightList,
  rentalTypeMessage,
} from './rentalPresentation'
import { rentalPricePerM2 } from './rentals'
import { rentalSavedSafeUrl } from './rentalSaved'
import {
  RENTAL_GUARANTEE_PUBLISHED,
  RENTAL_SOURCE_LABEL,
  rentalPriceLabel,
  totalMonthlyUyu,
  type RentalListItem,
  type RentalOffer,
} from './rentals'

/** El `t` local de utils/rentalMessages.ts (vue-i18n): clave y valores. */
export type RentalQuickViewTranslate = (key: string, values?: Record<string, unknown>) => string

export interface RentalQuickViewOptions {
  usdUyu: number
  locale: string
  /** El instante del render de la lista: la antigüedad se mide igual que en la tarjeta. */
  now: Date
  t: RentalQuickViewTranslate
}

export interface RentalQuickViewModel {
  title: string
  /** «Pocitos, Montevideo»; vacío si el aviso no dice dónde. */
  place: string
  /** El total mensual si el aviso publica los gastos comunes; si no, el alquiler. */
  price: string
  /** Qué es esa cifra: «Alquiler + gastos comunes» o «Alquiler». */
  priceLabel: string
  /** El desglose, y la cotización cuando algún monto está en dólares. */
  priceNote: string
  /** Lo que evita leer mal el precio, arriba de él. */
  notices: QuickViewNotice[]
  /** La baja de precio o, si no hubo, la diferencia entre portales. */
  compare: { text: string; icon: string | null } | null
  facts: QuickViewFact[]
  /** El aviso que se muestra, para «Ver en <portal>». */
  external: { href: string; label: string } | null
}

const SEPARATOR = '\u00A0· '

/** El aviso del que salen precio, gastos y condiciones: el que cumple los filtros, o el primero. */
export function rentalQuickViewOffer(property: RentalListItem): RentalOffer | undefined {
  return property.matchingOffer ?? property.offers[0]
}

/**
 * ¿Hay fotos que la lista no mandó? Con la galería entera ya en la tarjeta (o sin ninguna foto)
 * la vista rápida no pide nada.
 */
export function rentalQuickViewNeedsGallery(
  property: Pick<RentalListItem, 'galleryPreview' | 'photoCount'>
): boolean {
  if (!property.galleryPreview || typeof property.photoCount !== 'number') return true
  return property.photoCount > property.galleryPreview.length
}

export function rentalQuickView(
  property: RentalListItem,
  { usdUyu, locale, now, t }: RentalQuickViewOptions
): RentalQuickViewModel {
  const offer = rentalQuickViewOffer(property)
  /** Qué pasó, si ya no se ofrece: el precio es el que pedía y los otros portales no se comparan. */
  const { closed } = property
  const money = (value: number, currency: RentalOffer['currency'] = 'UYU') =>
    rentalTight(rentalMoney(value, currency, locale))

  const total = offer ? totalMonthlyUyu(offer, usdUyu) : null
  const rent = offer
    ? money(offer.price, offer.currency)
    : rentalTight(rentalPriceLabel(property.price, property.currency, usdUyu))

  const noteParts: string[] = []
  if (total !== null) noteParts.push(rentalTight(`${rent} ${t('rent').toLowerCase()}`))
  if (offer?.commonExpenses === 0) noteParts.push(rentalTight(t('noExpenses')))
  else if (!offer || offer.commonExpenses === null || !offer.commonExpensesCurrency)
    noteParts.push(rentalTight(t('expensesUnknown')))
  else {
    const amount = rentalTight(
      `${t('expenses')}: ${money(offer.commonExpenses, offer.commonExpensesCurrency)}`
    )
    // La aclaración se puede partir: pegada al monto no entraba en un renglón de teléfono.
    noteParts.push(
      offer.commonExpensesSource === 'description'
        ? `${amount} (${t('expensesFromDescription')})`
        : amount
    )
  }
  const inDollars = offer?.currency === 'USD' || offer?.commonExpensesCurrency === 'USD'
  if (inDollars && usdUyu > 0)
    noteParts.push(rentalTight(t('rate', { rate: rentalRate(usdUyu, locale) })))

  const notices: QuickViewNotice[] = []
  if (offer?.currencyInferred) notices.push({ type: 'info', text: t('currencyInferred') })
  if (offer?.stayPriceSuspect)
    notices.push({ type: 'warning', text: `${t('stayPriceChip')} ${t('stayPriceNote')}` })
  if (offer?.terms?.includes('invernal'))
    notices.push({ type: 'warning', text: t('quickWinterNote') })

  let compare: RentalQuickViewModel['compare'] = null
  const drop = property.priceDrop
  const gap = closed ? null : portalPriceGap(property)
  if (drop)
    compare = {
      icon: null,
      text: t('dropLine', {
        pct: rentalNumber(drop.pct, locale),
        from: rentalTight(rentalPriceLabel(drop.from, drop.currency, 0)),
        date: rentalReadingDate(drop.at, locale) || t('unknown'),
      }),
    }
  else if (gap)
    compare = {
      icon: 'mdi-swap-horizontal',
      // Dice «alquiler»: debajo va la columna de portales, que muestra totales con gastos comunes,
      // y sin la palabra las dos cifras parecían contradecirse.
      text: t('quickGapLine', {
        cheap: RENTAL_SOURCE_LABEL[gap.cheapestSource],
        dear: RENTAL_SOURCE_LABEL[gap.runnerUpSource],
        diff: money(gap.diffUyu),
        pct: rentalNumber(gap.diffPct, locale),
      }),
    }

  const { propertyType, bedrooms, bathrooms, area } = property
  const perM2 = rentalPricePerM2(property)
  const listed = closed ? null : rentalListedFor(property, now)
  const rows: Array<[label: string, value: string | false | null | undefined]> = [
    [t('type'), t(rentalTypeMessage(propertyType))],
    [t('bedrooms'), bedrooms === 0 ? t('studio') : bedrooms !== null && String(bedrooms)],
    [t('bathrooms'), bathrooms !== null && String(bathrooms)],
    // Con separador de miles y sin partirse: «1.200 m²».
    [t('mapArea'), !!area && `${rentalNumber(area, locale)}\u00A0m²`],
    [t('quickPerM2'), perM2 !== null && rentalTight(t('pricePerM2', { price: money(perM2) }))],
    [
      t('quickGuarantees'),
      rentalTightList(
        (offer?.guarantees ?? [])
          .filter(guarantee => RENTAL_GUARANTEE_PUBLISHED.includes(guarantee))
          .map(guarantee => t(guarantee))
      ),
    ],
    [
      t('quickDeclared'),
      // Frases, no cifras: se pueden partir en sus espacios. Pegadas («Dueño directo declarado»)
      // no entraban en media columna y se cortaban a mitad de palabra.
      [
        offer?.petsAllowed && t('pets'),
        (offer?.parkingSpaces ?? 0) > 0 && t('parking'),
        offer?.furnished && t('furnished'),
        offer?.furnished === false && t('unfurnished'),
        offer?.ownerDirect?.declared && t('owner'),
      ]
        .filter((part): part is string => typeof part === 'string' && part.length > 0)
        .join(SEPARATOR),
    ],
    [
      t('term'),
      offer?.terms?.includes('invernal')
        ? t('termWinter')
        : offer?.terms?.includes('anual') && t('termAnnual'),
    ],
    [
      t('quickListed'),
      // La frase se parte en sus espacios; la cifra queda pegada a su unidad («14 días»).
      listed &&
        t(listed.basis === 'published' ? 'listedPublished' : 'listedObserved', {
          days: listed.days,
        }).replace(/(\d) (?=\p{L})/gu, '$1\u00A0'),
    ],
  ]

  const href = !closed || closedLinkWorks(closed) ? rentalSavedSafeUrl(offer?.url) : null
  return {
    title: rentalDisplayTitle(property.title),
    place: rentalDisplayZone(property),
    price: total === null ? rent : money(total),
    priceLabel: closed
      ? total === null
        ? 'Pedía de alquiler'
        : 'Pedía, con gastos comunes'
      : t(total === null ? 'rent' : 'rentAndExpenses'),
    priceNote: noteParts.join(SEPARATOR),
    notices,
    compare,
    facts: [
      ...(closed ? closedFacts(closed, 'alquileres', locale) : []),
      ...rows
        .filter((row): row is [string, string] => typeof row[1] === 'string' && row[1].length > 0)
        .map(([label, value]) => ({ label, value })),
    ],
    external:
      offer && href
        ? { href, label: t('mapOpen', { source: RENTAL_SOURCE_LABEL[offer.source] }) }
        : null,
  }
}
