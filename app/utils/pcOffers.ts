// Los filtros, el orden y los textos de `/componentes-pc-uruguay`: una fila por OFERTA de una pieza de
// PC (tienda, Mercado Libre o Marketplace, nueva o usada). La misma lista alimenta el «Cambiar» del
// armador. Son ~4.000 filas que el servidor tiene en memoria (`server/utils/pcData.ts`), así que
// filtrar, contar y ordenar es una sola función, la misma que corre la vista previa de dev.
import { computerAvisoPath, computerMoney, computerUsd } from './computadoras'
import { multiFilterLabel, multiFilterLike, multiFilterList, multiFilterOf } from './multiFilter'
import { orderedRange } from './orderedRange'
import { directoryPage } from './pageWithinResults'
import type { PcBetterHint } from './pcBetter'
import {
  PC_PARTS_PATH,
  PC_ROLES,
  PC_ROLE_PLURAL,
  PC_SLUG,
  pcFits,
  pcIsRole,
  pcPublicOffer,
  type PcOffer,
  type PcParts,
  type PcRole,
  type PcStatus,
  type PcStoredOffer,
} from './pcBuilder'

export const PC_OFFERS_PER_PAGE = 30
/** Una oferta que nadie volvió a ver en estos días no se muestra, aunque el job se haya frenado. */
export const PC_OFFERS_FRESH_DAYS = 5
/** Desde cuánto menos que la mediana se la llama «buen precio». */
export const PC_GOOD_PRICE_PCT = 10

export const PC_OFFER_CONDITIONS = Object.freeze({ nuevo: 'Nuevo', usado: 'Usado' } as const)
export const PC_OFFER_SOCKETS = Object.freeze([
  'AM5',
  'AM4',
  'LGA1851',
  'LGA1700',
  'LGA1200',
  'LGA1151',
  'LGA1150',
  'LGA1155',
] as const)
export const PC_OFFER_DDR = Object.freeze(['ddr5', 'ddr4', 'ddr3'] as const)

/** Las opciones de lista cerrada que pueden viajar en el evento de filtros. */
export const PC_OFFER_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  pieza: PC_ROLES,
  estado: Object.keys(PC_OFFER_CONDITIONS),
  zocalo: PC_OFFER_SOCKETS,
  ddr: PC_OFFER_DDR,
  buenas: ['1'],
})

export const PC_OFFER_SORT_ITEMS = Object.freeze([
  { title: 'Mejor precio contra la mediana', value: 'oferta', short: 'Mejor precio' },
  { title: 'Menor precio', value: 'precio_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'precio_desc', short: 'Mayor precio' },
  { title: 'Más rendimiento', value: 'rendimiento', short: 'Rendimiento' },
  { title: 'Más rendimiento por dólar', value: 'relacion', short: 'Por dólar' },
  { title: 'Recién aparecidas', value: 'recientes', short: 'Recientes' },
] as const)
export type PcOfferSort = (typeof PC_OFFER_SORT_ITEMS)[number]['value']
export const PC_OFFER_SORTS: readonly string[] = PC_OFFER_SORT_ITEMS.map(item => item.value)

export interface PcOffersQuery {
  q: string
  /** Los de lista llevan varios valores separados por coma (`utils/multiFilter.ts`). */
  pieza: string
  modelo: string
  estado: string
  vende: string
  zocalo: string
  ddr: string
  precioMinUsd: number | null
  precioMaxUsd: number | null
  buenas: boolean
  orden: PcOfferSort
  pagina: number
}
export type PcOffersQueryKey = keyof PcOffersQuery

const amount = (value: unknown): number | null => {
  const number = Number(String(value ?? '').replace(/\D/g, ''))
  return number > 0 && number < 1_000_000 ? number : null
}

export function pcOffersQuery(raw: Record<string, unknown>): PcOffersQuery {
  const text = (value: unknown) => String(Array.isArray(value) ? value[0] : (value ?? '')).trim()
  const [min, max] = orderedRange(amount(raw.precioMinUsd), amount(raw.precioMaxUsd))
  const orden = text(raw.orden)
  return {
    q: text(raw.q).slice(0, 80),
    pieza: multiFilterOf(raw.pieza, PC_ROLES),
    modelo: multiFilterLike(raw.modelo, PC_SLUG, true),
    estado: multiFilterOf(raw.estado, Object.keys(PC_OFFER_CONDITIONS)),
    vende: multiFilterLike(raw.vende, /^[a-z0-9-]{2,30}$/, true),
    zocalo: multiFilterOf(raw.zocalo, PC_OFFER_SOCKETS),
    ddr: multiFilterOf(raw.ddr, PC_OFFER_DDR),
    precioMinUsd: min,
    precioMaxUsd: max,
    buenas: text(raw.buenas) === '1' || raw.buenas === true,
    orden: PC_OFFER_SORT_ITEMS.find(item => item.value === orden)?.value ?? 'oferta',
    pagina: directoryPage(raw.pagina),
  }
}

export function pcOffersParams(query: PcOffersQuery): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of ['q', 'pieza', 'modelo', 'estado', 'vende', 'zocalo', 'ddr'] as const)
    if (query[key]) out[key] = query[key]
  if (query.precioMinUsd) out.precioMinUsd = String(query.precioMinUsd)
  if (query.precioMaxUsd) out.precioMaxUsd = String(query.precioMaxUsd)
  if (query.buenas) out.buenas = '1'
  if (query.orden !== 'oferta') out.orden = query.orden
  if (query.pagina > 1) out.pagina = String(query.pagina)
  return out
}

export const pcOffersWithout = (query: PcOffersQuery, keys: readonly string[]): PcOffersQuery =>
  pcOffersQuery({
    ...pcOffersParams({ ...query, pagina: 1 }),
    ...Object.fromEntries(keys.map(key => [key, undefined])),
  })

/** ¿Es una vista con filtros, otra página u otro orden? Sólo la dirección limpia se indexa. */
export const pcOffersFiltered = (query: PcOffersQuery): boolean =>
  Object.keys(pcOffersParams(query)).length > 0

export const pcOfferPlace = (offer: Pick<PcStoredOffer, 'source' | 'sellerId'>): string =>
  offer.source === 'store' ? offer.sellerId.replace(/^store:/, '') : offer.source

const plain = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()

/** El texto de cada oferta ya sin tildes: las seis listas de filtros lo miran una vez cada una. */
const searchTexts = new WeakMap<PcStoredOffer, string>()
function searchText(offer: PcStoredOffer): string {
  const known = searchTexts.get(offer)
  if (known !== undefined) return known
  const text = plain(`${offer.title} ${offer.label}`)
  searchTexts.set(offer, text)
  return text
}

/** ¿Cumple los filtros? `skip` saca uno: así cada lista cuenta lo que hay del otro lado. */
export function pcOfferMatches(
  offer: PcStoredOffer,
  query: PcOffersQuery,
  skip?: PcOffersQueryKey
): boolean {
  const has = (key: 'pieza' | 'estado' | 'vende' | 'zocalo' | 'ddr', value: string) =>
    skip === key || !query[key] || multiFilterList(query[key]).includes(value)
  if (!has('pieza', offer.role)) return false
  if (!has('estado', offer.condition === 'new' ? 'nuevo' : 'usado')) return false
  if (!has('vende', pcOfferPlace(offer))) return false
  if (!has('zocalo', offer.facts.socket ?? '')) return false
  if (!has('ddr', offer.facts.ramType ?? '')) return false
  if (query.modelo && skip !== 'modelo') {
    const wanted = multiFilterList(query.modelo)
    if (!offer.slugs.some(slug => wanted.includes(slug))) return false
  }
  if (query.precioMinUsd && offer.priceUsd < query.precioMinUsd) return false
  if (query.precioMaxUsd && offer.priceUsd > query.precioMaxUsd) return false
  if (query.buenas && !((offer.belowPct ?? 0) >= PC_GOOD_PRICE_PCT)) return false
  if (query.q) {
    const text = searchText(offer)
    if (
      !plain(query.q)
        .split(/\s+/)
        .every(word => text.includes(word))
    )
      return false
  }
  return true
}

const perDollar = (offer: PcStoredOffer) =>
  offer.score && offer.credible ? offer.score / offer.priceUsd : null

/** Lo que no tiene el dato por el que se ordena va siempre al final. */
export function pcSortOffers<T extends PcStoredOffer>(rows: readonly T[], sort: PcOfferSort): T[] {
  const key: Record<PcOfferSort, (offer: T) => number | string | null> = {
    oferta: offer => offer.belowPct,
    precio_asc: offer => -offer.priceUsd,
    precio_desc: offer => offer.priceUsd,
    rendimiento: offer => offer.score,
    relacion: perDollar,
    recientes: offer => offer.firstSeen,
  }
  return rows
    .map(offer => ({ offer, value: key[sort](offer) }))
    .sort((a, b) => {
      if (a.value === null || b.value === null) {
        if (a.value !== b.value) return a.value === null ? 1 : -1
      } else if (a.value !== b.value) return a.value < b.value ? 1 : -1
      return a.offer.priceUsd - b.offer.priceUsd || (a.offer.id < b.offer.id ? -1 : 1)
    })
    .map(row => row.offer)
}

export interface PcFacet {
  value: string
  title: string
  label: string
  count: number
}
export type PcFacetName = 'pieza' | 'modelo' | 'estado' | 'vende' | 'zocalo' | 'ddr'
export type PcOfferFacets = Record<PcFacetName, PcFacet[]>
export const PC_EMPTY_FACETS: PcOfferFacets = Object.freeze({
  pieza: [],
  modelo: [],
  estado: [],
  vende: [],
  zocalo: [],
  ddr: [],
})
/** El buscador de modelos ofrece los que más avisos tienen; el resto sale por el texto. */
const MODEL_OPTIONS = 80

export function pcOfferFacets(rows: readonly PcStoredOffer[], query: PcOffersQuery): PcOfferFacets {
  const count = (
    name: PcFacetName,
    valueOf: (offer: PcStoredOffer) => [value: string, label: string] | null
  ): PcFacet[] => {
    const found = new Map<string, { label: string; count: number }>()
    for (const offer of rows) {
      const entry = pcOfferMatches(offer, query, name) ? valueOf(offer) : null
      if (!entry) continue
      const row = found.get(entry[0])
      if (row) row.count++
      else found.set(entry[0], { label: entry[1], count: 1 })
    }
    return [...found].map(([value, row]) => ({
      value,
      label: row.label,
      count: row.count,
      title: `${row.label} (${row.count.toLocaleString('es-UY')})`,
    }))
  }
  const inOrder = (facets: PcFacet[], order: readonly string[]) =>
    facets.sort((a, b) => order.indexOf(a.value) - order.indexOf(b.value))
  const byCount = (facets: PcFacet[]) =>
    facets.sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'))
  const chosen = multiFilterList(query.modelo)
  // Todos los gabinetes son «Gabinete»: no es un modelo para elegir.
  const models = byCount(
    count('modelo', offer => (offer.role === 'case' ? null : [offer.slug, offer.label]))
  )
  return {
    pieza: inOrder(
      count('pieza', offer => [offer.role, PC_ROLE_PLURAL[offer.role]]),
      PC_ROLES
    ),
    modelo: models.filter((facet, index) => index < MODEL_OPTIONS || chosen.includes(facet.value)),
    estado: inOrder(
      count('estado', offer =>
        offer.condition === 'new' ? ['nuevo', 'Nuevo'] : ['usado', 'Usado']
      ),
      Object.keys(PC_OFFER_CONDITIONS)
    ),
    vende: byCount(count('vende', offer => [pcOfferPlace(offer), pcOfferSeller(offer)])),
    zocalo: inOrder(
      count('zocalo', offer =>
        offer.facts.socket && (PC_OFFER_SOCKETS as readonly string[]).includes(offer.facts.socket)
          ? [offer.facts.socket, offer.facts.socket]
          : null
      ),
      PC_OFFER_SOCKETS
    ),
    ddr: inOrder(
      count('ddr', offer =>
        offer.facts.ramType ? [offer.facts.ramType, offer.facts.ramType.toUpperCase()] : null
      ),
      PC_OFFER_DDR
    ),
  }
}

/** Un aviso del listado, con lo que hay mejor por esa plata (`utils/pcBetter.ts`). */
export type PcListedOffer = PcOffer & { better?: PcBetterHint | null }

export interface PcOffersResponse {
  status: PcStatus
  generatedAt: string
  total: number
  page: number
  perPage: number
  items: PcListedOffer[]
  facets: PcOfferFacets
  /** Cuántas ofertas hay por fuente, sin filtros. */
  sources: Array<{ id: string; name: string; count: number }>
  /** Una foto de cada pieza; sin ella, su ícono. */
  photos?: Partial<Record<PcRole, string>>
}

export const pcEmptyOffers = (query: PcOffersQuery, status: PcStatus): PcOffersResponse => ({
  status,
  generatedAt: '',
  total: 0,
  page: query.pagina,
  perPage: PC_OFFERS_PER_PAGE,
  items: [],
  facets: PC_EMPTY_FACETS,
  sources: [],
})

/** Una oferta guardada sin ningún dato técnico puede venir de la base sin `facts`. */
export const pcWithFacts = (offers: readonly PcStoredOffer[]): PcStoredOffer[] =>
  offers.map(offer => (offer.facts ? offer : { ...offer, facts: {} }))

/**
 * La respuesta del listado. `around` son las piezas que ya están en el armado: con ellas sólo queda
 * lo que entra. La pieza que se está cambiando no se compara consigo misma.
 */
export function pcOffersAnswer(
  offers: readonly PcStoredOffer[],
  generatedAt: string,
  query: PcOffersQuery,
  around: readonly string[] = []
): PcOffersResponse {
  const parts: PcParts = {}
  if (around.length)
    for (const offer of offers)
      if (around.includes(offer.id) && offer.role !== query.pieza)
        parts[offer.role] = pcPublicOffer(offer)
  const pool = Object.keys(parts).length
    ? offers.filter(offer => pcFits(pcPublicOffer(offer), parts))
    : offers
  const found = pcSortOffers(
    pool.filter(offer => pcOfferMatches(offer, query)),
    query.orden
  )
  const start = (query.pagina - 1) * PC_OFFERS_PER_PAGE
  const sources = new Map<string, PcOffersResponse['sources'][number]>()
  for (const offer of offers) {
    const id = pcOfferPlace(offer)
    const row = sources.get(id) ?? { id, name: pcOfferSeller(offer), count: 0 }
    row.count++
    sources.set(id, row)
  }
  return {
    status: offers.length ? 'ok' : 'preparing',
    generatedAt,
    total: found.length,
    page: query.pagina,
    perPage: PC_OFFERS_PER_PAGE,
    items: found.slice(start, start + PC_OFFERS_PER_PAGE).map(pcPublicOffer),
    facets: pcOfferFacets(pool, query),
    sources: [...sources.values()].sort((a, b) => b.count - a.count),
  }
}

export interface PcOfferChip {
  key: string
  label: string
  keys: PcOffersQueryKey[]
}

export function pcOfferChips(query: PcOffersQuery, facets: PcOfferFacets): PcOfferChip[] {
  const chips: PcOfferChip[] = []
  const named = (name: PcFacetName) => (value: string) =>
    facets[name].find(facet => facet.value === value)?.label ??
    (pcIsRole(value) ? PC_ROLE_PLURAL[value] : value.replace(/^[a-z]+:/, '').replace(/[-:]/g, ' '))
  if (query.q) chips.push({ key: 'q', label: `«${query.q}»`, keys: ['q'] })
  for (const name of ['pieza', 'modelo', 'estado', 'vende', 'zocalo', 'ddr'] as const)
    if (query[name])
      chips.push({ key: name, label: multiFilterLabel(query[name], named(name)), keys: [name] })
  if (query.precioMinUsd || query.precioMaxUsd) {
    const { precioMinUsd: min, precioMaxUsd: max } = query
    chips.push({
      key: 'precio',
      label:
        min && max
          ? `${computerUsd(min)} a ${computerUsd(max)}`
          : min
            ? `Desde ${computerUsd(min)}`
            : `Hasta ${computerUsd(max!)}`,
      keys: ['precioMinUsd', 'precioMaxUsd'],
    })
  }
  if (query.buenas)
    chips.push({ key: 'buenas', label: 'Por debajo de la mediana', keys: ['buenas'] })
  return chips
}

// ── Textos de una oferta ───────────────────────────────────────────────────

export const pcOfferSeller = (offer: Pick<PcOffer, 'source' | 'sellerName'>): string =>
  offer.source === 'facebook'
    ? 'Facebook Marketplace'
    : offer.source === 'mercadolibre'
      ? 'Mercado Libre'
      : (offer.sellerName ?? 'Tienda')

/** A dónde lleva: la ficha propia si es un aviso del directorio, y si no la página del vendedor. */
export const pcOfferTarget = (
  offer: Pick<PcOffer, 'listing' | 'url'>
): { to: string | null; href: string | null } =>
  offer.listing
    ? { to: computerAvisoPath(offer.listing), href: null }
    : { to: null, href: /^https:\/\//.test(offer.url) ? offer.url : null }

export function pcOfferPrice(offer: Pick<PcOffer, 'price' | 'currency' | 'priceUsd'>): {
  main: string
  usd: string | null
} {
  return {
    main: computerMoney(offer.price, offer.currency),
    usd: offer.currency === 'UYU' ? `≈ ${computerUsd(offer.priceUsd)}` : null,
  }
}

/** Cómo está su precio contra la mediana de su pieza en el mismo estado; null si no se puede decir. */
export function pcOfferDeal(
  offer: Pick<PcOffer, 'belowPct' | 'medianUsd' | 'condition' | 'credible'>
): { text: string; good: boolean } | null {
  if (offer.belowPct == null || !offer.medianUsd) return null
  const state = offer.condition === 'new' ? 'nueva' : 'usada'
  const median = `la mediana ${state} (${computerUsd(offer.medianUsd)})`
  if (offer.belowPct >= PC_GOOD_PRICE_PCT)
    return { text: `${offer.belowPct} % menos que ${median}`, good: true }
  if (offer.belowPct <= -PC_GOOD_PRICE_PCT)
    return { text: `${-offer.belowPct} % más que ${median}`, good: false }
  return { text: `Cerca de ${median}`, good: false }
}

/** Los avisos de un modelo, en el directorio de piezas. */
export const pcOffersOf = (slug: string, state?: 'new' | 'used') => ({
  path: PC_PARTS_PATH,
  query: { modelo: slug, ...(state ? { estado: state === 'new' ? 'nuevo' : 'usado' } : {}) },
})
