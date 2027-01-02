// The filters of the land directory as the reader sees them: the chips of a search and the options of
// each menu. PURE module, in Spanish; the same rules as landText.ts for a sentence with a figure.
import { advertEntryCapLabel } from './advertFacts'
import { slugifyDepartment } from './departments'
import {
  LAND_FEATURES,
  LAND_KINDS,
  LAND_REASONS,
  LAND_SEA,
  LAND_SELLERS,
  LAND_SOILS,
  LAND_SOURCES,
  type LandFacet,
  type LandFacetKey,
  type LandFacets,
  type LandQuery,
} from './land'
import { LAND_HECTARE, landNumber as formatNumber } from './landText'
import { multiFilterList } from './multiFilter'

/** The filters that take several options. */
export type LandMenuKey = Exclude<LandFacetKey, 'oportunidades'>

export interface LandChip {
  key: string
  label: string
  /** What taking it out clears. */
  keys: Array<keyof LandQuery>
  /** The names of a filter with several, one element each: that is how they get translated. */
  parts?: string[]
  /** A place, a seller or what the reader typed: never translated. */
  verbatim?: boolean
}

const LISTS: Partial<Record<LandFacetKey, ReadonlyArray<{ id: string; label: string }>>> = {
  tipo: LAND_KINDS.map(({ id, plural }) => ({ id, label: plural })),
  tiene: LAND_FEATURES,
  suelo: LAND_SOILS,
  vende: LAND_SELLERS,
  motivo: LAND_REASONS,
  fuente: LAND_SOURCES,
}

/** «punta-del-este» → «Punta del Este», for a place the answer no longer names. */
const placeOf = (key: string): string =>
  key
    .slice(key.indexOf('/') + 1)
    .split('-')
    .map(word =>
      word.length > 3 || /^\d/.test(word) ? word[0]!.toUpperCase() + word.slice(1) : word
    )
    .join(' ')
    .replace(/^./, first => first.toUpperCase())

/** The name of an option, also when no advert of the search has it any more. */
export function landOptionLabel(key: LandMenuKey, value: string, facets: LandFacets): string {
  const known =
    facets[key]?.find(option => option.value === value)?.label ??
    LISTS[key]?.find(({ id }) => id === value)?.label
  if (known) return known
  if (key === 'zona') return placeOf(value)
  return key === 'inmobiliaria' ? 'Una inmobiliaria' : value
}

export interface LandMenuItem {
  title: string
  value: string
  /** The name alone, for the chip of what was picked. */
  label: string
}
/** The options of a menu with how many adverts each leaves; the picked ones stay even with none. */
export function landMenu(
  key: LandMenuKey,
  picked: readonly string[],
  facets: LandFacets
): LandMenuItem[] {
  const options: LandFacet[] = facets[key] ?? []
  const missing = picked.filter(value => !options.some(option => option.value === value))
  return [
    ...options.map(({ value, label, count }) => ({
      title: `${label} (${formatNumber(count)})`,
      value,
      label,
    })),
    ...missing.map(value => {
      const label = landOptionLabel(key, value, facets)
      return { title: label, value, label }
    }),
  ]
}

/** The places of the departments picked; all of them when none is. */
export function landZoneMenu(
  picked: readonly string[],
  departments: readonly string[],
  facets: LandFacets
): LandMenuItem[] {
  const menu = landMenu('zona', picked, facets)
  return departments.length ? menu.filter(({ value }) => landZoneIn(value, departments)) : menu
}
export const landZoneIn = (zone: string, departments: readonly string[]): boolean =>
  departments.some(name => zone.startsWith(`${slugifyDepartment(name)}/`))

/** Its unit is the one of what is being looked for: a lot in m², a farm or a field in hectares. */
export const landInHectares = (kinds: readonly string[]): boolean =>
  kinds.length > 0 && !kinds.includes('terreno')
/** What was typed, in whole m²: 0,57 × 10.000 is 5.699,99… and would leave out the land of 5.700. */
export const landMetres = (shown: number | null, hectares: boolean): number | null =>
  shown !== null && hectares ? Math.round(shown * LAND_HECTARE) : shown

const isNumber = (value: number | null): value is number => value !== null

function priceLabel(min: number | null, max: number | null): string {
  if (isNumber(min) && isNumber(max))
    return `Entre US$ ${formatNumber(min)} y US$ ${formatNumber(max)}`
  return isNumber(min) ? `Desde US$ ${formatNumber(min)}` : `Hasta US$ ${formatNumber(max!)}`
}
function unitLabel(min: number | null, max: number | null): string {
  if (isNumber(min) && isNumber(max))
    return `Entre US$ ${formatNumber(min)} y US$ ${formatNumber(max)} por m²`
  return isNumber(min)
    ? `Desde US$ ${formatNumber(min)} por m²`
    : `Hasta US$ ${formatNumber(max!)} por m²`
}
function surfaceLabel(min: number | null, max: number | null): string {
  if ((min ?? max)! >= LAND_HECTARE) {
    const from = (min ?? 0) / LAND_HECTARE
    const to = (max ?? 0) / LAND_HECTARE
    if (isNumber(min) && isNumber(max))
      return `Entre ${formatNumber(from, 2)} y ${formatNumber(to, 2)} ha`
    return isNumber(min) ? `Desde ${formatNumber(from, 2)} ha` : `Hasta ${formatNumber(to, 2)} ha`
  }
  if (isNumber(min) && isNumber(max)) return `Entre ${formatNumber(min)} y ${formatNumber(max)} m²`
  return isNumber(min) ? `Desde ${formatNumber(min)} m²` : `Hasta ${formatNumber(max!)} m²`
}

/**
 * The filters in place, one chip each. `deals` is the opportunities page: there, asking for them is
 * the page and not a filter.
 */
export function landFilterChips(
  query: LandQuery,
  facets: LandFacets,
  { deals = false }: { deals?: boolean } = {}
): LandChip[] {
  const chips: LandChip[] = []
  const add = (key: keyof LandQuery, label: string, extra: Partial<LandChip> = {}) =>
    chips.push({ key, label, keys: [key], ...extra })
  const list = (key: LandMenuKey, word: 'o' | 'y' = 'o', verbatim = false) => {
    const parts = multiFilterList(query[key]).map(value => landOptionLabel(key, value, facets))
    if (parts.length) add(key, parts.join(` ${word} `), { parts, ...(verbatim && { verbatim }) })
  }
  const range = (
    min: 'preciomin' | 'supmin' | 'm2min',
    max: 'preciomax' | 'supmax' | 'm2max',
    label: (from: number | null, to: number | null) => string
  ) => {
    if (isNumber(query[min]) || isNumber(query[max]))
      add(min, label(query[min], query[max]), { keys: [min, max] })
  }

  if (query.q) add('q', `«${query.q}»`, { verbatim: true })
  if (query.oportunidades && !deals && !query.motivo && !query.firmes)
    add('oportunidades', 'Sólo oportunidades')
  list('motivo')
  if (query.firmes) add('firmes', 'Comparación firme')
  list('departamento', 'o', true)
  list('zona', 'o', true)
  list('tipo')
  range('preciomin', 'preciomax', priceLabel)
  if (isNumber(query.entregamax)) add('entregamax', advertEntryCapLabel(query.entregamax))
  range('supmin', 'supmax', surfaceLabel)
  range('m2min', 'm2max', unitLabel)
  if (query.mar) add('mar', LAND_SEA.find(({ id }) => id === query.mar)!.label)
  list('tiene', 'y')
  if (isNumber(query.frente)) add('frente', `Frente de ${formatNumber(query.frente, 1)} m o más`)
  list('suelo')
  if (isNumber(query.debajo))
    add('debajo', `Al menos ${formatNumber(query.debajo)} % menos que los parecidos`)
  if (query.bajo) add('bajo', 'Bajó de precio')
  if (query.libre) add('libre', 'Sin construcciones')
  if (query.seco) add('seco', 'Fuera de zona inundable')
  if (query.fotos) add('fotos', 'Con fotos')
  list('vende')
  list('inmobiliaria', 'o', true)
  if (query.dias) add('dias', landDaysLabel(Number(query.dias)))
  list('fuente', 'o', true)
  if (query.claves.length)
    add('claves', `Una selección de ${formatNumber(query.claves.length)} avisos`)
  return chips
}

export const landDaysLabel = (days: number): string =>
  days === 1 ? 'Publicado en el último día' : `Publicado en los últimos ${formatNumber(days)} días`

/** What the list holds, in plural: «terrenos», «chacras y campos», «avisos». */
export function landNoun(query: Pick<LandQuery, 'tipo'>, total: number): string {
  if (query.tipo === 'terreno') return total === 1 ? 'terreno' : 'terrenos'
  if (query.tipo === 'chacra') return total === 1 ? 'chacra' : 'chacras'
  if (query.tipo === 'campo') return total === 1 ? 'campo' : 'campos'
  return total === 1 ? 'aviso' : 'avisos'
}
