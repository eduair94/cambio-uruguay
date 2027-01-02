import { advertClaimsLabel } from '../../utils/advertFacts'
import { ARMADOR_ZONE_BARRIOS } from '../../utils/armadores'
import { CARS_NEW_PATH, CARS_PATH } from '../../utils/cars'
import { CAR_PARTS_PATH } from '../../utils/carPartsDirectory'
import {
  COMPUTADORAS_PATH,
  computerFilterChips,
  computerNormalizeQuery,
} from '../../utils/computadoras'
import {
  CORTACESPED_PATH,
  cortacespedFilterChips,
  cortacespedNormalizeQuery,
} from '../../utils/cortacesped'
import { listingAlertChips } from '../../utils/listingAlerts'
import { MOTOS_PATH } from '../../utils/motos'
import { PHONES_PATH, phoneFilterChips, phoneNormalizeQuery } from '../../utils/phoneDirectory'
import { PROPERTY_MACRO_ZONES } from '../../utils/propertyMacroZones'
import { PROPERTY_SALES_PATH } from '../../utils/propertySales'
import { rentalAvailabilityCopy } from '../../utils/rentalAvailabilityMessages'
import { rentalMessages } from '../../utils/rentalMessages'
import { rentalTypeMessage } from '../../utils/rentalPresentation'
import { normalizeRentalQuery, RENTAL_SOURCE_LABEL } from '../../utils/rentals'
import { searchLandingDirectory } from '../../utils/searchLandings/core'
import { shareDepartment } from '../../utils/shareSummary'
import {
  TECNOLOGIA_CATEGORIES,
  TECNOLOGIA_PAGES,
  tecnologiaFilterChips,
  tecnologiaNormalizeQuery,
} from '../../utils/tecnologia'

// What the page and the preview of a short link (/s/<id>) say about a search. The link is minted by
// anyone, so nothing its author typed may be printed under the site's name: each directory below drops
// the filters whose value is free text (the search box, a brand, a model, a seller…) and names the
// rest with its own chips, whose words come from closed lists and numbers. The person who shares sends
// ALL the filters in the message and the card, which their own browser draws (utils/shareFilters.ts).
// tests/unit/shareFilterLabels.test.ts puts hostile text in every parameter.

type Input = Record<string, string>
type Labels = (input: Input, locale: string) => string[]

/** Filters that name a place, checked against the 19 departments instead of dropped. */
const PLACES = new Set(['department', 'departamento'])

const without = (input: Input, free: string): Input => {
  const dropped = new Set(free.split(' '))
  return Object.fromEntries(
    Object.entries(input).flatMap(([key, value]) => {
      const shown = dropped.has(key) ? null : PLACES.has(key) ? shareDepartment(value) : value
      return shown ? [[key, shown]] : []
    })
  )
}

/** Neighbourhoods the site itself knows by name. */
const NEIGHBORHOODS = new Set([
  ...Object.values(ARMADOR_ZONE_BARRIOS).flat(),
  ...PROPERTY_MACRO_ZONES.flatMap(zone => zone.neighborhoods),
])

function rentalLabels(raw: Input, locale: string): string[] {
  const language = locale === 'en' || locale === 'pt' ? locale : 'es'
  const messages = rentalMessages[language] as Record<string, string>
  const say = (key: string, n: number | string = '') => {
    const forms = (messages[key] ?? '').split(' | ')
    return (n === 1 ? forms[0]! : forms.at(-1)!).replace('{n}', String(n))
  }
  const number = (value: number) =>
    value.toLocaleString(language === 'en' ? 'en-US' : language === 'pt' ? 'pt-BR' : 'es-UY')
  const query = normalizeRentalQuery(
    without(raw, 'q agency sinBarrios sinPalabras refLat refLng refLabel')
  )
  const labels: string[] = []
  const add = (label: string | false | '' | null) => label && labels.push(label)

  add(query.department)
  if (query.neighborhoods.every(name => NEIGHBORHOODS.has(name)))
    add(
      PROPERTY_MACRO_ZONES.find(zone => zone.neighborhoods.join() === query.neighborhoods.join())
        ?.name ?? query.neighborhoods.join(', ')
    )
  for (const type of query.types) add(say(rentalTypeMessage(type)))
  if (query.excludeTypes?.length) {
    const items = query.excludeTypes.map(type => say(rentalTypeMessage(type))).join(', ')
    add(say('without').replace('{items}', items))
  }
  if (query.sharedLiving)
    add(say(query.sharedLiving === 'solo' ? 'sharedLivingOnly' : 'sharedLivingHideChip'))
  if (query.sinceDays)
    add(query.sinceDays === 1 ? say('sinceYesterday') : say('sinceLastDays', query.sinceDays))
  add(query.priceDropped && say('priceDroppedChip'))
  if (query.bedrooms !== null)
    add(
      query.bedrooms === 0
        ? say('studio')
        : say(query.bedroomsExact ? 'bedroomCount' : 'bedroomsAtLeast', query.bedrooms)
    )
  for (const key of [
    'bathrooms',
    'areaMin',
    'areaMax',
    'priceMin',
    'priceMax',
    'monthlyMax',
    'expensesMax',
  ] as const) {
    const value = query[key]
    if (value !== null) add(say(`chip-${key}`, number(value)))
  }
  add(query.pets && say('pets'))
  add(query.parking && say('parking'))
  add(query.furnished && say('furnished'))
  add(query.unfurnished === true && say('unfurnished'))
  add(query.owner && say('owner'))
  add(query.withExpenses && say('expensesKnown'))
  add(query.hideStayPrices && say('hideStayPrices'))
  add(query.multi && say('multi'))
  if (query.term) add(say(query.term === 'invernal' ? 'termWinter' : 'termAnnual'))
  add(query.currency)
  if (query.availability !== 'all')
    add(
      rentalAvailabilityCopy(language)[
        query.availability === 'hide_multiple' ? 'chipMultiple' : 'chipAny'
      ]
    )
  const portal = (key: string) => RENTAL_SOURCE_LABEL[key as keyof typeof RENTAL_SOURCE_LABEL]
  add(query.source && portal(query.source))
  if (query.excludeSources?.length)
    add(say('without').replace('{items}', query.excludeSources.map(portal).join(', ')))
  add(query.guarantees.map(guarantee => say(guarantee)).join(', '))
  add(query.amenities.map(amenity => say(`amenity-${amenity}`)).join(', '))
  add(advertClaimsLabel(query.dice ?? []))
  add(query.sedes.length > 0 && `${say('nearby')} · ${query.radioKm} km`)
  const services = query.servicios ?? []
  const best = services.filter(service => service.max === null)
  if (best.length)
    add(
      say('serviceChips').replace(
        '{items}',
        best.map(({ attribute }) => say(`serviceChip-${attribute}`)).join(', ')
      )
    )
  for (const { attribute, max } of services)
    if (max !== null) add(say(`serviceMax-${attribute}`, number(max)))
  return labels
}

const DIRECTORIES: Readonly<Record<string, Labels>> = {
  [CARS_PATH]: input => listingAlertChips('car-search', without(input, 'q brand model'), 'es'),
  [CARS_NEW_PATH]: input =>
    listingAlertChips(
      'car-search',
      { ...without(input, 'q brand model'), estado: input.estado === 'todos' ? 'todos' : '0km' },
      'es'
    ),
  [MOTOS_PATH]: input => listingAlertChips('moto-search', without(input, 'q marca modelo'), 'es'),
  [CAR_PARTS_PATH]: input =>
    listingAlertChips('part-search', without(input, 'q marca modelo'), 'es'),
  [PROPERTY_SALES_PATH]: (input, locale) =>
    listingAlertChips(
      'sale-search',
      without(input, 'q locality neighborhood seller agency'),
      locale
    ),
  [COMPUTADORAS_PATH]: input =>
    computerFilterChips(
      computerNormalizeQuery(
        without(input, 'q grupo familia procesador placa gpu marcaEquipo linea juego')
      )
    ).map(chip => chip.label),
  [CORTACESPED_PATH]: input =>
    cortacespedFilterChips(
      cortacespedNormalizeQuery(without(input, 'q marca motorMarca vendedor'))
    ).map(chip => chip.label),
  [PHONES_PATH]: input =>
    phoneFilterChips(phoneNormalizeQuery(without(input, 'q marca modelo')), []).map(
      chip => chip.label
    ),
  '/alquileres-uruguay': rentalLabels,
  ...Object.fromEntries(
    TECNOLOGIA_CATEGORIES.map((category): [string, Labels] => [
      TECNOLOGIA_PAGES[category].path,
      input =>
        tecnologiaFilterChips(
          tecnologiaNormalizeQuery(without(input, 'q modelo marca vendedor'), category)
        ).map(chip => chip.label),
    ])
  ),
}
/** Their chips are written in Spanish only; in the other languages the generic summary stands. */
const TRANSLATED = new Set([PROPERTY_SALES_PATH, '/alquileres-uruguay'])

/** The filters of a shared search, named by its directory. Empty for any other page. */
export function sharedFilterLabels(path: string, locale: string): string[] {
  const url = new URL(path, 'https://cambio-uruguay.com')
  const base = url.pathname.replace(/^\/(?:en|pt)(?=\/|$)/, '')
  // The brand of a part travels in the path.
  const directory = base.startsWith(`${CAR_PARTS_PATH}/`)
    ? CAR_PARTS_PATH
    : searchLandingDirectory(base)
  const labels = DIRECTORIES[directory]
  if (!labels || (locale !== 'es' && !TRANSLATED.has(directory))) return []
  return labels(Object.fromEntries(url.searchParams), locale)
}
