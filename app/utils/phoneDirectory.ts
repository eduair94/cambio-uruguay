// The filters of /celulares-uruguay and of its search pages: what the address says, which models match
// and what each filter offers. The catalogue is one small answer (~70 models), so the page filters what
// it already has instead of asking again. PURE module: the tests and the search pages read it.
import {
  multiFilterLabel,
  multiFilterLike,
  multiFilterList,
  multiFilterOf,
  multiFilterParts,
} from './multiFilter'
import { phoneMoney, type PhoneHubCard, type PhoneHubResponse } from './phones'

export const PHONES_PATH = '/celulares-uruguay'
export const PHONES_ANCHOR = 'cel-resultados'

/** Filters that take several values, travelling as `a,b`. */
export const PHONE_MULTI_KEYS = ['marca', 'modelo', 'memoria'] as const

export const PHONE_STORAGE_GB = [32, 64, 128, 256, 512, 1024, 2048] as const
const MAX_PRICE_UYU = 1_000_000

export const PHONE_SORT_ITEMS = [
  { title: 'Marca y modelo', value: 'modelo' },
  { title: 'Menor precio', value: 'precio' },
  { title: 'Mayor precio', value: 'precio_desc' },
  { title: 'Más vendedores', value: 'vendedores' },
] as const
export type PhoneSort = (typeof PHONE_SORT_ITEMS)[number]['value']
const DEFAULT_SORT: PhoneSort = 'modelo'
export const PHONE_SORTS: readonly PhoneSort[] = PHONE_SORT_ITEMS.map(item => item.value)
/** The filter values that may travel in a measurement (utils/directoryFilterTracking.ts). */
export const PHONE_TRACKED_VALUES = { memoria: PHONE_STORAGE_GB.map(String) }

export interface PhoneQuery {
  q: string
  marca: string
  /** A model without its storage: `apple-iphone-13`. */
  modelo: string
  memoria: string
  precioMin: number | null
  precioMax: number | null
  orden: PhoneSort
}
export type PhoneQueryKey = keyof PhoneQuery

export interface PhoneDirectoryCard extends PhoneHubCard {
  brand: string
  /** `apple-iphone-13`, the value of the model filter. */
  model: string
}

export interface PhoneFacet {
  value: string
  label: string
  count: number
}
export interface PhoneFacets {
  brands: PhoneFacet[]
  models: PhoneFacet[]
  storages: PhoneFacet[]
}

export interface PhoneFilterChip {
  key: string
  keys: PhoneQueryKey[]
  label: string
}

/** Lower case, without accents: how a search and a name are compared. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()

const first = (value: unknown): string => {
  const one = Array.isArray(value) ? value[0] : value
  return typeof one === 'string' || typeof one === 'number' ? String(one).trim() : ''
}

function price(value: unknown): number | null {
  const raw = first(value)
  if (!/^\d{1,7}$/.test(raw)) return null
  const amount = Number(raw)
  return amount <= MAX_PRICE_UYU ? amount : null
}

export const phoneStorageLabel = (gb: number | string): string =>
  Number(gb) >= 1024 ? `${Number(gb) / 1024} TB` : `${gb} GB`

export function phoneNormalizeQuery(raw: Record<string, unknown>): PhoneQuery {
  const orden = first(raw.orden)
  let precioMin = price(raw.precioMin)
  let precioMax = price(raw.precioMax)
  if (precioMin !== null && precioMax !== null && precioMin > precioMax)
    [precioMin, precioMax] = [precioMax, precioMin]
  return {
    q: first(raw.q).replace(/[<>]/g, '').replace(/\s+/g, ' ').slice(0, 60).trim(),
    marca: multiFilterLike(raw.marca, /^[a-z0-9-]{1,40}$/, true),
    modelo: multiFilterLike(raw.modelo, /^[a-z0-9-]{2,80}$/, true),
    memoria: multiFilterOf(multiFilterParts(raw.memoria).join(','), PHONE_TRACKED_VALUES.memoria),
    precioMin,
    precioMax,
    orden: PHONE_SORT_ITEMS.find(item => item.value === orden)?.value ?? DEFAULT_SORT,
  }
}

/** The query as the address writes it: only what differs from the whole directory. */
export function phoneQueryParams(query: PhoneQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.q) params.q = query.q
  if (query.marca) params.marca = query.marca
  if (query.modelo) params.modelo = query.modelo
  if (query.memoria) params.memoria = query.memoria
  if (query.precioMin !== null) params.precioMin = String(query.precioMin)
  if (query.precioMax !== null) params.precioMax = String(query.precioMax)
  if (query.orden !== DEFAULT_SORT) params.orden = query.orden
  return params
}

export function phoneQueryWithout(query: PhoneQuery, keys: readonly PhoneQueryKey[]): PhoneQuery {
  return phoneNormalizeQuery(
    Object.fromEntries(
      Object.entries(phoneQueryParams(query)).filter(
        ([key]) => !keys.includes(key as PhoneQueryKey)
      )
    )
  )
}

/** Every model of the hub's answer, in its reading order, with what the filters need. */
export function phoneDirectoryCards(
  response: Pick<PhoneHubResponse, 'brands'> | null | undefined
): PhoneDirectoryCard[] {
  return (response?.brands ?? []).flatMap(group =>
    group.models.map(card => ({
      ...card,
      brand: group.brand,
      brandLabel: group.brandLabel,
      model: card.slug.replace(/-\d+(?:gb|tb)$/, ''),
    }))
  )
}

function matches(card: PhoneDirectoryCard, query: PhoneQuery): boolean {
  if (query.marca && !multiFilterList(query.marca).includes(card.brand)) return false
  if (query.modelo && !multiFilterList(query.modelo).includes(card.model)) return false
  if (query.memoria && !multiFilterList(query.memoria).includes(String(card.storageGb)))
    return false
  if (query.precioMin !== null && card.bestNewUyu < query.precioMin) return false
  if (query.precioMax !== null && card.bestNewUyu > query.precioMax) return false
  if (!query.q) return true
  // «128gb» and «128 GB» are the same storage.
  const name = plain(`${card.brandLabel} ${card.name}`)
  const text = `${name} ${name.replace(/(\d) (gb|tb)\b/g, '$1$2')}`
  return plain(query.q)
    .split(' ')
    .every(word => text.includes(word))
}

const SORTS: Record<PhoneSort, ((a: PhoneDirectoryCard, b: PhoneDirectoryCard) => number) | null> =
  {
    modelo: null,
    precio: (a, b) => a.bestNewUyu - b.bestNewUyu,
    precio_desc: (a, b) => b.bestNewUyu - a.bestNewUyu,
    vendedores: (a, b) => b.newSellers - a.newSellers || a.bestNewUyu - b.bestNewUyu,
  }

export function phoneSearch(
  cards: readonly PhoneDirectoryCard[],
  query: PhoneQuery
): PhoneDirectoryCard[] {
  const found = cards.filter(card => matches(card, query))
  const compare = SORTS[query.orden]
  return compare ? found.sort(compare) : found
}

function facet(
  cards: readonly PhoneDirectoryCard[],
  value: (card: PhoneDirectoryCard) => string,
  label: (card: PhoneDirectoryCard) => string
): PhoneFacet[] {
  const rows = new Map<string, PhoneFacet>()
  for (const card of cards) {
    const row = rows.get(value(card))
    if (row) row.count++
    else rows.set(value(card), { value: value(card), label: label(card), count: 1 })
  }
  return [...rows.values()]
}

/** What each filter offers, counted with the other filters in place. */
export function phoneFacets(cards: readonly PhoneDirectoryCard[], query: PhoneQuery): PhoneFacets {
  const without = (...keys: PhoneQueryKey[]) => phoneSearch(cards, phoneQueryWithout(query, keys))
  return {
    // A model belongs to one brand: with one chosen, the other brands would all count zero.
    brands: facet(
      without('marca', 'modelo'),
      card => card.brand,
      card => card.brandLabel
    ),
    models: facet(
      without('modelo'),
      card => card.model,
      card => `${card.brandLabel} ${card.familyLabel}`
    ),
    storages: facet(
      without('memoria'),
      card => String(card.storageGb),
      card => phoneStorageLabel(card.storageGb)
    ).sort((a, b) => Number(a.value) - Number(b.value)),
  }
}

/** How many offers of new phones these models add up to: one per seller of each model. */
export const phoneOffers = (cards: readonly PhoneDirectoryCard[]): number =>
  cards.reduce((sum, card) => sum + card.newSellers, 0)

/** The filters in place, as the reader named them. `cards` gives the names of brands and models. */
export function phoneFilterChips(
  query: PhoneQuery,
  cards: readonly PhoneDirectoryCard[]
): PhoneFilterChip[] {
  const chips: Array<Omit<PhoneFilterChip, 'key'>> = []
  if (query.q) chips.push({ keys: ['q'], label: `"${query.q}"` })
  if (query.marca)
    chips.push({
      keys: ['marca'],
      label: multiFilterLabel(
        query.marca,
        brand => cards.find(card => card.brand === brand)?.brandLabel ?? brand
      ),
    })
  if (query.modelo)
    chips.push({
      keys: ['modelo'],
      label: multiFilterLabel(
        query.modelo,
        model => cards.find(card => card.model === model)?.familyLabel ?? model
      ),
    })
  if (query.memoria)
    chips.push({ keys: ['memoria'], label: multiFilterLabel(query.memoria, phoneStorageLabel) })
  if (query.precioMin !== null && query.precioMax !== null)
    chips.push({
      keys: ['precioMin', 'precioMax'],
      label: `${phoneMoney(query.precioMin)} a ${phoneMoney(query.precioMax)}`,
    })
  else if (query.precioMin !== null)
    chips.push({ keys: ['precioMin'], label: `Desde ${phoneMoney(query.precioMin)}` })
  else if (query.precioMax !== null)
    chips.push({ keys: ['precioMax'], label: `Hasta ${phoneMoney(query.precioMax)}` })
  return chips.map(chip => ({ ...chip, key: chip.keys[0]! }))
}
