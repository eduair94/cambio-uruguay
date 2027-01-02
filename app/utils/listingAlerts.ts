/**
 * Saved searches for the listing directories that are not rentals: used cars, used motos, homes for
 * sale, car parts, computers, PC components, home equipment, electric scooters and bikes, lawn mowers,
 * solar equipment and containers. Each kind normalises with its own directory's normaliser and
 * serialiser, so a stored alert and the page it came from can never disagree about what the search means.
 */
import { advertClaimsLabel, advertEntryCapLabel } from './advertFacts'
import { RentalAlertValidationError } from './alertErrors'
import {
  CAR_PARTS_PATH,
  carPartsEmptyFacets,
  carPartsFilterChips,
  carPartsNormalizeQuery,
  carPartsQueryParams,
} from './carPartsDirectory'
import { carsFilterChips, carsQueryParams, normalizeCarsQuery } from './cars'
import {
  COMPUTADORAS_PATH,
  computerFilterChips,
  computerNormalizeQuery,
  computerQueryParams,
} from './computadoras'
import {
  CONTENEDOR_PATHS,
  contenedorChips,
  contenedorNormalize,
  contenedorParams,
  contenedorScopeOf,
} from './contenedores'
import {
  CORTACESPED_EMPTY_FACETS,
  CORTACESPED_PATH,
  cortacespedFilterChips,
  cortacespedNormalizeQuery,
  cortacespedQueryParams,
} from './cortacesped'
import { equiparCategoryPage } from './equiparCategoryPages'
import {
  EQUIPAR_PRODUCTOS_PATH,
  equiparProductosChips,
  equiparProductosNormalize,
  equiparProductosParams,
  type EquiparProductosFacets,
  type RetailProductosVertical,
} from './equiparProductos'
import { MOVILIDAD_MODEL_HUBS, isMovilidadModelCategoria } from './movilidadModelos'
import { motoFilterChips, motoNormalizeQuery, motoQueryParams, type MotoFacets } from './motos'
import { multiFilterList } from './multiFilter'
import { PC_PARTS_PATH } from './pcBuilder'
import { PC_EMPTY_FACETS, pcOfferChips, pcOffersParams, pcOffersQuery } from './pcOffers'
import { propertyMacroZone } from './propertyMacroZones'
import {
  PROPERTY_SALES_PATH,
  normalizePropertySalesQuery,
  propertySalesQueryToParams,
} from './propertySales'
import { propertySaleSourceName, propertySalesMessages } from './propertySalesMessages'
import {
  SOLAR_EQ_PATH,
  solarEquipmentChips,
  solarEquipmentNormalize,
  solarEquipmentParams,
  type SolarEquipmentFacets,
} from './solarEquipment'
import {
  isTecnologiaCategory,
  TECNOLOGIA_PAGES,
  tecnologiaEmptyFacets,
  tecnologiaFilterChips,
  tecnologiaNormalizeQuery,
  tecnologiaQueryParams,
} from './tecnologia'

export const LISTING_ALERT_KINDS = [
  'car-search',
  'moto-search',
  'sale-search',
  'part-search',
  'computer-search',
  'pcpart-search',
  'home-search',
  'mobility-search',
  'mower-search',
  'solar-search',
  'container-search',
  'tech-search',
] as const
export type ListingAlertKind = (typeof LISTING_ALERT_KINDS)[number]

export function isListingAlertKind(value: unknown): value is ListingAlertKind {
  return (LISTING_ALERT_KINDS as readonly unknown[]).includes(value)
}

/**
 * The comparison against other adverts has no own price to fall from, and a followed advert
 * («Avisarme si se vende») only reports that it sold or was reserved.
 */
export function kindSupportsPriceDrops(kind: string): boolean {
  return kind !== 'rental-opportunity' && kind !== 'listing-watch' && kind !== 'lead-search'
}

/** Layout, paging and "seen in the last N days": an alert only ever looks at what is new. */
const PRESENTATION = new Set([
  'sort',
  'page',
  'perPage',
  'view',
  'keys',
  'sinceDays',
  'recent',
  // El "publicado en los últimos N días" de motos: la misma idea que `sinceDays` de autos.
  'dias',
  // El orden y la página del directorio de repuestos.
  'orden',
  'pagina',
  'refLat',
  'refLng',
  'refLabel',
])

interface ListingDirectory {
  path: string
  params: (input: Record<string, unknown>) => Record<string, string>
  /**
   * The directory reads every filter on its own, so each one is tried alone. Without it the filters
   * may only exist together (a part's model without its brand, the litres of a fridge without the
   * category) and the page drops them as a set: every one given has to survive.
   */
  alone?: { allowed: ReadonlySet<string>; defaults: Record<string, unknown> }
  /** A value the page accepts and an alert cannot follow. */
  refuses?: (params: Record<string, string>) => boolean
  /** The filter that chooses the page, for a directory that lives on two. */
  place?: { key: string; values: readonly string[]; path: (value: string | undefined) => string }
}

const homeParams = (vertical: RetailProductosVertical) => (input: Record<string, unknown>) =>
  equiparProductosParams(equiparProductosNormalize(input, vertical))

const DIRECTORIES: Record<ListingAlertKind, ListingDirectory> = {
  'car-search': {
    path: '/autos-usados-uruguay',
    alone: {
      allowed: new Set(Object.keys(normalizeCarsQuery({}))),
      defaults: { ...normalizeCarsQuery({}) },
    },
    params: input => carsQueryParams(normalizeCarsQuery(input)),
  },
  'moto-search': {
    path: '/motos-usadas-uruguay',
    alone: {
      allowed: new Set(Object.keys(motoNormalizeQuery({}))),
      defaults: { ...motoNormalizeQuery({}) },
    },
    params: input => motoQueryParams(motoNormalizeQuery(input)),
  },
  'sale-search': {
    path: PROPERTY_SALES_PATH,
    alone: {
      allowed: new Set([...Object.keys(normalizePropertySalesQuery({})), 'dueno']),
      defaults: { ...normalizePropertySalesQuery({}) },
    },
    params: input => propertySalesQueryToParams(normalizePropertySalesQuery(input)),
  },
  'part-search': {
    path: CAR_PARTS_PATH,
    params: input => carPartsQueryParams(carPartsNormalizeQuery(input)),
  },
  'computer-search': {
    path: COMPUTADORAS_PATH,
    params: input => computerQueryParams(computerNormalizeQuery(input)),
  },
  'pcpart-search': {
    path: PC_PARTS_PATH,
    params: input => pcOffersParams(pcOffersQuery(input)),
  },
  'home-search': {
    path: EQUIPAR_PRODUCTOS_PATH,
    params: homeParams('equipar'),
    // «Precio dudoso» shows the adverts whose price is not one: nobody waits for those.
    refuses: params => 'precio' in params,
  },
  'mobility-search': {
    path: MOVILIDAD_MODEL_HUBS['monopatin-electrico'],
    params: homeParams('movilidad'),
    // Without its category the search would mix scooters and bikes, which no page does.
    refuses: params => 'precio' in params || !params.categoria,
    place: {
      key: 'categoria',
      values: Object.keys(MOVILIDAD_MODEL_HUBS),
      path: value =>
        MOVILIDAD_MODEL_HUBS[isMovilidadModelCategoria(value) ? value : 'monopatin-electrico'],
    },
  },
  'mower-search': {
    path: CORTACESPED_PATH,
    params: input => cortacespedQueryParams(cortacespedNormalizeQuery(input)),
  },
  'solar-search': {
    path: SOLAR_EQ_PATH,
    params: input => solarEquipmentParams(solarEquipmentNormalize(input)),
  },
  'container-search': {
    path: CONTENEDOR_PATHS.contenedores,
    // `ambito` is the page (homes or containers), not a filter of its own URL.
    params: input => ({
      ...contenedorParams(contenedorNormalize(input)),
      ambito: contenedorScopeOf(input.ambito),
    }),
    place: {
      key: 'ambito',
      values: Object.keys(CONTENEDOR_PATHS),
      path: value => CONTENEDOR_PATHS[contenedorScopeOf(value)],
    },
  },
  'tech-search': {
    path: TECNOLOGIA_PAGES.consola.path,
    // `categoria` is the page, and each one has its own filters.
    params: input =>
      isTecnologiaCategory(input.categoria)
        ? {
            ...tecnologiaQueryParams(tecnologiaNormalizeQuery(input, input.categoria)),
            categoria: input.categoria,
          }
        : {},
    refuses: params => !params.categoria,
    place: {
      key: 'categoria',
      values: Object.keys(TECNOLOGIA_PAGES),
      path: value => TECNOLOGIA_PAGES[isTecnologiaCategory(value) ? value : 'consola'].path,
    },
  },
}

/** The directory's address: the one of these filters, when it lives on two pages. */
export function listingAlertPath(
  kind: ListingAlertKind,
  filters: Record<string, unknown> = {}
): string {
  const { path, place } = DIRECTORIES[kind]
  const chosen = place && filters[place.key]
  return chosen ? place.path(String(chosen)) : path
}

/** The stored filters as the page's own query: without the one that already chose the page. */
export function listingAlertUrlFilters(
  kind: ListingAlertKind,
  filters: Record<string, string>
): Record<string, string> {
  const place = DIRECTORIES[kind].place
  return Object.fromEntries(Object.entries(filters).filter(([key]) => key !== place?.key))
}

/** The directory a page belongs to, and the filter the page itself chooses: `listingAlertPath` read back. */
export function listingAlertOfPath(
  path: string
): { kind: ListingAlertKind; filters: Record<string, string> } | null {
  for (const kind of LISTING_ALERT_KINDS) {
    const { path: own, place } = DIRECTORIES[kind]
    if (!place) {
      if (own === path) return { kind, filters: {} }
      continue
    }
    const value = place.values.find(option => place.path(option) === path)
    if (value) return { kind, filters: { [place.key]: value } }
  }
  return null
}

const populated = (value: unknown) =>
  value !== undefined && value !== null && value !== '' && !(Array.isArray(value) && !value.length)

function filterParams(directory: ListingDirectory, input: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(directory.params(input)).filter(([key]) => !PRESENTATION.has(key))
  )
}

/** Reject criteria the directory would drop instead of turning a narrow alert into a broad one. */
export function normalizeListingAlertFilters(
  kind: ListingAlertKind,
  input: unknown
): Record<string, string> {
  if (
    input === null ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).length > 45
  )
    throw new RentalAlertValidationError('invalid_alert')
  const directory = DIRECTORIES[kind]
  const { alone } = directory
  const empty = alone ? JSON.stringify(filterParams(directory, {})) : ''
  const kept: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (PRESENTATION.has(key) || !populated(value)) continue
    if (Array.isArray(value) || (alone && !alone.allowed.has(key)))
      throw new RentalAlertValidationError('unsupported_filter')
    if (!['string', 'number', 'boolean'].includes(typeof value) || String(value).length > 200)
      throw new RentalAlertValidationError('invalid_alert')
    kept[key] = value
    if (!alone) continue
    const neutral =
      ['0', 'all', 'false'].includes(String(value)) || String(alone.defaults[key]) === String(value)
    if (JSON.stringify(filterParams(directory, { [key]: value })) === empty && !neutral)
      throw new RentalAlertValidationError('unsupported_filter')
  }
  const params = filterParams(directory, kept)
  if (!alone && Object.keys(kept).some(key => !(key in params)))
    throw new RentalAlertValidationError('unsupported_filter')
  if (directory.refuses?.(params)) throw new RentalAlertValidationError('unsupported_filter')
  return Object.fromEntries(Object.entries(params).sort(([a], [b]) => a.localeCompare(b)))
}

/** "citroen-c4-picasso" → "Citroen C4 Picasso": the directory shows facet names we do not store. */
function slugName(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ')
}

const SALE_LABELS: Record<string, string> = {
  q: 'keywords',
  department: 'department',
  locality: 'locality',
  neighborhood: 'neighborhood',
  zone: 'zone',
  type: 'type',
  bedrooms: 'bedrooms',
  bathrooms: 'bathrooms',
  minPrice: 'minPrice',
  maxPrice: 'maxPrice',
  minArea: 'minArea',
  maxArea: 'maxArea',
  parking: 'parking',
  furnished: 'furnished',
  photos: 'photos',
  amenity: 'amenity',
  seller: 'seller',
  agency: 'selectedAgency',
  owner: 'owner',
  source: 'source',
  rentDeal: 'rentalDeals',
  presale: 'presale',
  dice: 'advertFacts',
  entregaMax: 'advertFacts',
}
const SALE_FLAGS = new Set([
  'rentDeal',
  'presale',
  'agency',
  'owner',
  'parking',
  'furnished',
  'photos',
])

/** Facet names we do not store, from their slugs: «sur-solar» → «Sur Solar». */
const named = (value: string) =>
  multiFilterList(value).map(item => ({ value: item, label: slugName(item), count: 0 }))

const MOBILITY_NAMES: Record<string, string> = {
  'monopatin-electrico': 'Monopatines eléctricos',
  'bicicleta-electrica': 'Bicicletas eléctricas',
}
const homeChips = (vertical: RetailProductosVertical, filters: Record<string, unknown>) => {
  const query = equiparProductosNormalize(filters, vertical)
  const facet = (slug: string, name = slugName(slug)) => (slug ? [{ slug, name, count: 0 }] : [])
  const category = query.categoria
  return equiparProductosChips(query, {
    categorias: facet(category, MOBILITY_NAMES[category] ?? equiparCategoryPage(category)?.label),
    variantes: facet(query.variante),
    marcas: facet(query.marca),
    // A seller's key is `store:motociclo`: the source is not part of its name.
    vendedores: facet(query.vendedor, slugName(query.vendedor.replace(/^[a-z]+:/, ''))),
  } as EquiparProductosFacets)
}

/** The directories whose page prints its own chips from the query alone. */
const CHIPS: Partial<
  Record<ListingAlertKind, (filters: Record<string, unknown>) => { label: string }[]>
> = {
  'computer-search': filters => computerFilterChips(computerNormalizeQuery(filters)),
  'pcpart-search': filters => pcOfferChips(pcOffersQuery(filters), PC_EMPTY_FACETS),
  'home-search': filters => homeChips('equipar', filters),
  'mobility-search': filters => homeChips('movilidad', filters),
  'mower-search': filters => {
    const query = cortacespedNormalizeQuery(filters)
    return cortacespedFilterChips(query, {
      ...CORTACESPED_EMPTY_FACETS,
      brands: named(query.marca),
      sellers: named(query.vendedor),
    })
  },
  'solar-search': filters => {
    const query = solarEquipmentNormalize(filters)
    return solarEquipmentChips(query, {
      marca: named(query.marca),
      vende: [],
    } as unknown as SolarEquipmentFacets)
  },
  'tech-search': filters => {
    if (!isTecnologiaCategory(filters.categoria)) return []
    const query = tecnologiaNormalizeQuery(filters, filters.categoria)
    return [
      { label: TECNOLOGIA_PAGES[query.categoria].name },
      ...tecnologiaFilterChips(query, {
        ...tecnologiaEmptyFacets(),
        modelo: named(query.modelo),
        marca: named(query.marca),
        // A seller's key is `store:motociclo`: the source is not part of its name.
        vendedor: named(query.vendedor).map(item => ({
          ...item,
          label: slugName(item.value.replace(/^[a-z]+:/, '')),
        })),
      }),
    ]
  },
  'container-search': filters => [
    { label: contenedorScopeOf(filters.ambito) === 'casas' ? 'Casas contenedor' : 'Contenedores' },
    ...contenedorChips(contenedorNormalize(filters)),
  ],
}

/** The same chips the directory shows above its results, as plain text for the alert summary. */
export function listingAlertChips(
  kind: ListingAlertKind,
  filters: Record<string, unknown>,
  locale: string
): string[] {
  if (kind === 'car-search') {
    const query = normalizeCarsQuery(filters)
    const named = (slug: string) => (slug ? [{ slug, name: slugName(slug), count: 0 }] : [])
    return carsFilterChips(query, {
      brands: named(query.brand),
      models: named(query.model),
    }).map(chip => chip.label)
  }
  if (kind === 'moto-search') {
    const query = motoNormalizeQuery(filters)
    return motoFilterChips(query, {
      brands: named(query.marca),
      models: named(query.modelo),
    } as MotoFacets).map(chip => chip.label)
  }
  if (kind === 'part-search') {
    const query = carPartsNormalizeQuery(filters)
    // «Fiat · Uno», not «Fiat · Fiat Uno»: a model's slug starts with its brand's.
    const named = (value: string, prefix = '') =>
      multiFilterList(value).map(item => ({
        value: item,
        label: slugName(item.slice(prefix.length)),
        count: 0,
      }))
    return carPartsFilterChips(query, {
      ...carPartsEmptyFacets(),
      brands: named(query.marca),
      models: named(query.modelo, `${query.marca}-`),
    }).map(chip => chip.label)
  }
  const chips = CHIPS[kind]?.(filters)
  if (chips) return chips.map(chip => chip.label)
  const lang = locale.startsWith('en') ? 'en' : locale.startsWith('pt') ? 'pt' : 'es'
  const messages = propertySalesMessages[lang] as Record<string, string>
  const query = normalizePropertySalesQuery(filters)
  const money = new Intl.NumberFormat(lang === 'es' ? 'es-UY' : lang === 'pt' ? 'pt-BR' : 'en-US')
  return Object.entries(propertySalesQueryToParams(query))
    .filter(([key]) => key in SALE_LABELS)
    .map(([key, value]) => {
      if (key === 'dice') return advertClaimsLabel(query.dice)
      if (key === 'entregaMax') return advertEntryCapLabel(Number(value))
      const label = messages[SALE_LABELS[key]!] ?? key
      if (SALE_FLAGS.has(key)) return label
      const shown =
        key === 'type' || key === 'amenity'
          ? (messages[value] ?? value)
          : key === 'source'
            ? propertySaleSourceName(value)
            : key === 'minPrice' || key === 'maxPrice'
              ? `${query.currency} ${money.format(Number(value))}`
              : key === 'zone'
                ? (propertyMacroZone(value)?.name ?? value)
                : value
      return `${label}: ${shown}`
    })
}
