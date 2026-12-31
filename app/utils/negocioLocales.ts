// /donde-abrir-un-restaurante-uruguay: cada local en alquiler o en venta, con qué tipo de comida cerraría mejor ahí.
//
// El job `currency-negocios-nichos` deja qué hay alrededor de cada local (los tipos son espejo de
// classes/negocios/nichos/comida.ts); acá se le pone la plata con la misma cuenta que /donde-abrir-un-negocio-uruguay.
// Puro y sin Vue: lo usan la API, la página y vitest. Por qué así: docs/app/DONDE_ABRIR_UN_RESTAURANTE.md.
import type { Branch } from './branches'
import {
  type DirectoryFilterField,
  type ListChip,
  type ListFacets,
  type ListFilter,
  listChips,
  searchList,
} from './listSearch'
import { multiFilterLike, multiFilterList, multiFilterOf } from './multiFilter'
import type { CasePrices, NicheCell, NichesSnapshot, NicheZone, ShopOffer } from './negocioNichos'
import {
  buyCase,
  type BuyResult,
  type CaseContext,
  type CaseResult,
  type CaseSetup,
  evaluateCase,
  incomeEffect,
  type RubroEconomia,
  salesShare,
  salesSpread,
  setupOf,
  volumeOf,
} from './negocioRentabilidad'
import { NEGOCIO_RUBROS, negocioRubro } from './negociosRubros'
import { directoryPage, pageWithinResults } from './pageWithinResults'

export const PREMISES_PATH = '/donde-abrir-un-restaurante-uruguay'
export const PREMISES_PER_PAGE = 24

export interface FoodPremise extends ShopOffer {
  id: string
  lat: number
  lng: number
  around: { people: number; boardings: number | null; offices: number; shops: number }
  /** Locales de comida de cualquier tipo a 300 m. */
  food: number
  /** Del mismo tipo a 800 m, en el orden de `rubros`. */
  rivals: number[]
  /** Cuánto ayuda la cuadra a cada tipo, en el orden de `rubros`. Cero es una cuadra típica. */
  demand: (number | null)[]
  kitchen: 'hecha' | 'apta' | null
  keyMoney?: true
}
interface LocationCheck {
  places: number
  ratio: number
  r2: number
}
export interface FoodPremisesSnapshot {
  generatedAt: string
  rubros: string[]
  spread: number
  check: { metro: LocationCheck; interior: LocationCheck }
  excluded: { forbidden: number; indoors: number }
  premises: FoodPremise[]
}

// ── La cuenta ──────────────────────────────────────────────────────────────

/** Un local chico no puede vender lo de uno grande: por m², hasta un cuarto más que el típico. */
const PACKED = 1.25
/** Hasta dónde se estiran los tamaños que usa cada tipo. */
const FITS = [0.8, 1.2] as const
/** Donde casi todo se vende en verano: las opiniones son de esos meses, así que una buena cuadra no suma. */
const SEASONAL: ReadonlySet<string> = new Set([
  'punta-del-este',
  'piriapolis',
  'la-paloma',
  'atlantida',
  'parque-del-plata',
  'las-toscas',
  'marindia',
  'salinas',
])
export const isSeasonal = ({ zone }: Pick<ShopOffer, 'zone'>): boolean => SEASONAL.has(zone)

export const fitsKind = (m2: number, economia: RubroEconomia): boolean =>
  m2 >= economia.m2.low * FITS[0] && m2 <= economia.m2.high * FITS[1]

/**
 * Cuánto más o menos vende por la cuadra. Las opiniones de Google varían mucho más que las ventas: se pasan a la escala de lo
 * que separa a un local flojo de uno bueno del mismo tipo.
 */
export const locationEffect = (
  demand: number,
  spread: number,
  economia: Pick<RubroEconomia, 'sales'>
): number => Math.exp((demand * salesSpread(economia)) / spread)

export interface PremiseCase {
  context: CaseContext
  setup: CaseSetup
  result: CaseResult
  /** Sólo de un local en venta. */
  buy: BuyResult | null
}
/** Las cuentas de un tipo de comida en ese local, con su precio, su tamaño y su cocina. */
export function premiseCase(
  premise: FoodPremise,
  {
    economia,
    zone,
    cell,
    demand,
    spread,
    usdUyu,
    prices,
  }: CasePrices & {
    economia: RubroEconomia
    zone: NicheZone
    cell: Pick<NicheCell, 'count' | 'expected'>
    demand: number
    spread: number
  }
): PremiseCase {
  const context: CaseContext = { economia, zone, cell, prices, usdUyu }
  const usual = salesShare(
    economia,
    volumeOf(cell),
    incomeEffect(zone.income, economia.elasticity),
    locationEffect(demand, spread, economia)
  )
  const sells = Math.min(usual, (PACKED * premise.m2) / economia.m2.mid)
  const renting = premise.op === 'alquiler'
  const setup = setupOf(context, {
    m2: premise.m2,
    salesUyu: Math.round((economia.sales.mid * sells) / 1000) * 1000,
    ...(renting && { rentUyu: premise.price }),
    ...(premise.kitchen === 'hecha' && economia.equipped && { equipped: true }),
  })
  const result = evaluateCase(context, setup, renting)
  return {
    context,
    setup,
    result,
    buy: renting ? null : buyCase(context, setup, result, premise.price),
  }
}

/** Un tipo de comida en un local, en pocos números. */
export interface PremiseOption {
  rubro: string
  /** De cien locales así, cuántos cubrirían los costos y el sueldo del dueño pagando alquiler. */
  chance: number
  /** Por mes para el dueño que trabaja ahí. Si compró el local, sin alquiler. */
  takesUyu: number
  /** Lo mismo menos lo que ganaría empleado. */
  profitUyu: number
  /** Todo lo que hay que poner. Si se compra, con el local. */
  totalUsd: number
  /** Ganancia de un año sobre todo lo puesto, en %. */
  roiPct: number
  paybackMonths: number | null
  /** Del mismo tipo a 800 m. */
  rivals: number
}
export function optionOf(
  rubro: string,
  rivals: number,
  { result, buy }: PremiseCase
): PremiseOption {
  const { month, roiPct, paybackMonths } = buy ?? result
  return {
    rubro,
    chance: result.chance,
    takesUyu: Math.round(month.takesUyu),
    profitUyu: Math.round(month.profitUyu),
    totalUsd: Math.round(buy ? buy.totalUsd : result.entry.totalUsd),
    roiPct: Math.round(roiPct * 10) / 10,
    paybackMonths: paybackMonths && Math.round(paybackMonths),
    rivals,
  }
}

/** Un local con todo lo que se podría abrir ahí, de lo que mejor cierra a lo que peor. */
export interface PremiseRow extends FoodPremise {
  zoneName: string
  department: string
  options: PremiseOption[]
}
export const byChance = (a: PremiseOption, b: PremiseOption): number =>
  b.chance - a.chance || b.roiPct - a.roiPct

/** Con lo que se hace la cuenta de cualquier local de la lista. */
export function premiseDesk(
  { premises: _premises, rubros, spread }: FoodPremisesSnapshot,
  niches: NichesSnapshot,
  economiaOf: (rubro: string) => RubroEconomia | null
) {
  const zones = new Map(niches.zones.map(zone => [zone.id, zone]))
  const cells = new Map(niches.cells.map(cell => [`${cell.rubro} ${cell.zone}`, cell]))
  const kinds = rubros.flatMap((rubro, index) => {
    const economia = economiaOf(rubro)
    return economia ? [{ rubro, index, economia }] : []
  })
  const caseOf = (premise: FoodPremise, rubro: string): PremiseCase | null => {
    const kind = kinds.find(one => one.rubro === rubro)
    const zone = zones.get(premise.zone)
    const cell = cells.get(`${rubro} ${premise.zone}`)
    if (!kind || !zone || !cell || !fitsKind(premise.m2, kind.economia)) return null
    const demand = premise.demand[kind.index] ?? 0
    return premiseCase(premise, {
      economia: kind.economia,
      zone,
      cell,
      demand: isSeasonal(premise) ? Math.min(0, demand) : demand,
      spread,
      usdUyu: niches.usdUyu,
      prices: niches.prices,
    })
  }
  return {
    caseOf,
    /** null si no entra ninguno. */
    rowOf(premise: FoodPremise): PremiseRow | null {
      const zone = zones.get(premise.zone)
      const options = kinds.flatMap(({ rubro, index }) => {
        const found = caseOf(premise, rubro)
        return found ? [optionOf(rubro, premise.rivals[index] ?? 0, found)] : []
      })
      return zone && options.length
        ? {
            ...premise,
            zoneName: zone.name,
            department: zone.department,
            options: options.sort(byChance),
          }
        : null
    },
  }
}

// ── La lista ───────────────────────────────────────────────────────────────

export type PremisesFilterKey =
  'tipo' | 'para' | 'departamento' | 'zona' | 'poner' | 'tamano' | 'cocina'
export interface PremisesQuery extends Record<PremisesFilterKey, string> {
  q: string
  orden: string
  vista: 'lista' | 'mapa'
  pagina: number
}
export const PREMISES_FILTERS: readonly (DirectoryFilterField & { key: PremisesFilterKey })[] = [
  { key: 'tipo', label: 'Qué querés abrir', example: 'Cafeterías' },
  { key: 'para', label: 'Alquilar o comprar' },
  { key: 'departamento', label: 'Departamento', example: 'Montevideo' },
  { key: 'zona', label: 'Barrio o ciudad', example: 'Pocitos' },
  { key: 'poner', label: 'Cuánto podés poner' },
  { key: 'tamano', label: 'Tamaño' },
  { key: 'cocina', label: 'Cocina' },
]
export const PREMISES_SORTS = [
  { value: 'mejor', title: 'Los que mejor cierran', short: 'Mejores' },
  { value: 'deja', title: 'Los que más dejan por mes', short: 'Más dejan' },
  { value: 'poner', title: 'Los que piden menos plata', short: 'Menos plata' },
  { value: 'recupera', title: 'Los que se recuperan antes', short: 'Recupero' },
] as const

const OPS: Record<string, string> = { alquiler: 'En alquiler', venta: 'En venta' }
interface Step {
  value: string
  label: string
  most: number
}
const BUDGETS: readonly Step[] = [
  { value: '25', label: 'Hasta US$ 25.000', most: 25_000 },
  { value: '50', label: 'US$ 25.000 a 50.000', most: 50_000 },
  { value: '100', label: 'US$ 50.000 a 100.000', most: 100_000 },
  { value: '200', label: 'US$ 100.000 a 200.000', most: 200_000 },
  { value: 'mas', label: 'Más de US$ 200.000', most: Infinity },
]
const SIZES: readonly Step[] = [
  { value: '40', label: 'Hasta 40 m²', most: 40 },
  { value: '80', label: '41 a 80 m²', most: 80 },
  { value: '150', label: '81 a 150 m²', most: 150 },
  { value: 'mas', label: 'Más de 150 m²', most: Infinity },
]
const KITCHENS: Record<string, string> = {
  hecha: 'Ya fue de comida',
  apta: 'El aviso dice que sirve',
}
const stepOf = (steps: readonly Step[], value: number) => {
  const { value: id, label } = steps.find(({ most }) => value <= most)!
  return [{ value: id, label }]
}
const labels = (steps: readonly Step[]) => ({
  order: steps.map(({ value }) => value),
  labelOf: (id: string) => steps.find(({ value }) => value === id)?.label,
})
const named = (names: Record<string, string>) => ({
  order: Object.keys(names),
  labelOf: (id: string): string | undefined => names[id],
})
const slug = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')

const FILTERS: readonly ListFilter<PremiseRow, PremisesFilterKey>[] = [
  {
    key: 'tipo',
    order: NEGOCIO_RUBROS.map(({ key }) => key),
    valuesOf: ({ options }) =>
      options.map(({ rubro }) => ({ value: rubro, label: negocioRubro(rubro)!.title })),
    labelOf: value => negocioRubro(value)?.title,
  },
  { key: 'para', ...named(OPS), valuesOf: ({ op }) => [{ value: op, label: OPS[op]! }] },
  {
    key: 'departamento',
    valuesOf: ({ department }) => [{ value: slug(department), label: department }],
  },
  { key: 'zona', valuesOf: ({ zone, zoneName }) => [{ value: zone, label: zoneName }] },
  {
    key: 'poner',
    ...labels(BUDGETS),
    // Cada local vale por todo lo que se puede abrir ahí, no sólo por lo que mejor cierra.
    valuesOf: ({ options }) => [
      ...new Map(
        options.map(({ totalUsd }) => {
          const [step] = stepOf(BUDGETS, totalUsd)
          return [step!.value, step!]
        })
      ).values(),
    ],
  },
  { key: 'tamano', ...labels(SIZES), valuesOf: ({ m2 }) => stepOf(SIZES, m2) },
  {
    key: 'cocina',
    ...named(KITCHENS),
    valuesOf: ({ kitchen }) => (kitchen ? [{ value: kitchen, label: KITCHENS[kitchen]! }] : []),
  },
]

export function premisesQuery(raw: Readonly<Record<string, unknown>>): PremisesQuery {
  return {
    q: typeof raw.q === 'string' ? raw.q.replace(/\s+/g, ' ').trim().slice(0, 60) : '',
    tipo: multiFilterOf(
      raw.tipo,
      NEGOCIO_RUBROS.map(({ key }) => key)
    ),
    para: multiFilterOf(raw.para, Object.keys(OPS)),
    departamento: multiFilterLike(raw.departamento, /^[a-z-]{4,20}$/, true),
    zona: multiFilterLike(raw.zona, /^[a-z0-9-]{2,60}$/, true),
    poner: multiFilterOf(
      raw.poner,
      BUDGETS.map(({ value }) => value)
    ),
    tamano: multiFilterOf(
      raw.tamano,
      SIZES.map(({ value }) => value)
    ),
    cocina: multiFilterOf(raw.cocina, Object.keys(KITCHENS)),
    orden: PREMISES_SORTS.find(sort => sort.value === raw.orden)?.value ?? 'mejor',
    vista: raw.vista === 'mapa' ? 'mapa' : 'lista',
    pagina: directoryPage(raw.pagina),
  }
}
/** Lo que va en la URL: sin lo vacío ni lo que ya es el valor por defecto. */
export function premisesQueryParams(query: PremisesQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.q) params.q = query.q
  for (const { key } of PREMISES_FILTERS) if (query[key]) params[key] = query[key]
  if (query.orden !== 'mejor') params.orden = query.orden
  if (query.vista !== 'lista') params.vista = query.vista
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}
export type PremisesChipKey = 'q' | PremisesFilterKey
export function premisesQueryWithout(
  query: PremisesQuery,
  keys: readonly PremisesChipKey[]
): PremisesQuery {
  const next = { ...query, pagina: 1 }
  for (const key of keys) next[key] = ''
  return next
}
export type PremisesFacets = ListFacets<PremisesFilterKey>
export const premisesChips = (
  query: PremisesQuery,
  facets: PremisesFacets
): ListChip<PremisesFilterKey>[] => listChips(PREMISES_FILTERS, query, facets)

const SORTERS: Record<string, (a: PremiseOption, b: PremiseOption) => number> = {
  mejor: byChance,
  deja: (a, b) => b.takesUyu - a.takesUyu,
  poner: (a, b) => a.totalUsd - b.totalUsd,
  recupera: (a, b) =>
    (a.paybackMonths ?? Infinity) - (b.paybackMonths ?? Infinity) || byChance(a, b),
}

/** La tarjeta de un local: lo mejor que se puede abrir ahí y dos más. */
export interface PremiseCard extends Omit<PremiseRow, 'rivals' | 'demand' | 'title' | 'options'> {
  name: string
  options: Pick<PremiseOption, 'rubro' | 'chance' | 'takesUyu' | 'totalUsd'>[]
}
const CARD_OPTIONS = 3
const asCard = ({
  rivals: _rivals,
  demand: _demand,
  title: name,
  options,
  ...row
}: PremiseRow): PremiseCard => ({
  ...row,
  name,
  // El mapa trae miles de tarjetas: de cada tipo va sólo lo que se dibuja.
  options: options
    .slice(0, CARD_OPTIONS)
    .map(({ rubro, chance, takesUyu, totalUsd }) => ({ rubro, chance, takesUyu, totalUsd })),
})

const textOf = (row: PremiseRow): string => `${row.title} ${row.zoneName} ${row.department}`
function search(rows: readonly PremiseRow[], query: PremisesQuery) {
  const kinds = multiFilterList(query.tipo)
  const budgets = multiFilterList(query.poner)
  const sort = SORTERS[query.orden]!
  const ofKind = ({ rubro }: PremiseOption) => !kinds.length || kinds.includes(rubro)
  const ofBudget = ({ totalUsd }: PremiseOption) =>
    !budgets.length || budgets.includes(stepOf(BUDGETS, totalUsd)[0]!.value)
  // Con un tipo o una plata elegidos, cada local se mira por lo que se puede abrir así.
  const withOptions = (wanted: (option: PremiseOption) => boolean) =>
    rows.flatMap(row => {
      const options = row.options.filter(wanted)
      return options.length ? [{ ...row, options }] : []
    })
  const { found, facets } = searchList(
    withOptions(option => ofKind(option) && ofBudget(option)),
    FILTERS,
    query,
    textOf
  )
  for (const { options } of found) options.sort(sort)
  return {
    found: found.sort((a, b) => sort(a.options[0]!, b.options[0]!) || a.against - b.against),
    // Cada uno de los dos se cuenta sin su propia elección: si no, elegido uno los demás darían cero.
    facets: () => ({
      ...facets(),
      ...(kinds.length && {
        tipo: searchList(withOptions(ofBudget), FILTERS, { ...query, tipo: '' }, textOf).facets()
          .tipo,
      }),
      ...(budgets.length && {
        poner: searchList(withOptions(ofKind), FILTERS, { ...query, poner: '' }, textOf).facets()
          .poner,
      }),
    }),
  }
}

/** Un tipo de comida en todos los locales publicados donde entra. */
export interface KindSummary {
  rubro: string
  premises: number
  /** En cuántos quedaría algo después de pagarle el sueldo al dueño. */
  closes: number
  /** Lo del medio de esos locales. */
  chance: number
  takesUyu: number
  totalUsd: number
  /** Las zonas donde mejor cierra, con tres locales o más. */
  zones: { id: string; name: string; chance: number }[]
}
const middle = (values: readonly number[]): number =>
  values.slice().sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
const ZONE_PREMISES = 3
const ZONES_SHOWN = 3

/** Sólo con los de alquiler: comprar es otra cuenta. */
export function kindSummaries(rows: readonly PremiseRow[]): KindSummary[] {
  const all = new Map<string, { row: PremiseRow; option: PremiseOption }[]>()
  for (const row of rows)
    if (row.op === 'alquiler')
      for (const option of row.options)
        all.set(option.rubro, [...(all.get(option.rubro) ?? []), { row, option }])
  return [...all]
    .map(([rubro, cases]) => {
      const options = cases.map(({ option }) => option)
      const zones = new Map<string, { name: string; chances: number[] }>()
      for (const { row, option } of cases) {
        const zone = zones.get(row.zone) ?? { name: row.zoneName, chances: [] }
        zone.chances.push(option.chance)
        zones.set(row.zone, zone)
      }
      return {
        rubro,
        premises: cases.length,
        closes: options.filter(({ profitUyu }) => profitUyu > 0).length,
        chance: middle(options.map(({ chance }) => chance)),
        takesUyu: middle(options.map(({ takesUyu }) => takesUyu)),
        totalUsd: middle(options.map(({ totalUsd }) => totalUsd)),
        zones: [...zones]
          .filter(([, { chances }]) => chances.length >= ZONE_PREMISES)
          .map(([id, { name, chances }]) => ({ id, name, chance: middle(chances) }))
          .sort((a, b) => b.chance - a.chance || a.name.localeCompare(b.name, 'es'))
          .slice(0, ZONES_SHOWN),
      }
    })
    .sort((a, b) => b.closes / b.premises - a.closes / a.premises || b.chance - a.chance)
}

/** Los locales con sus cuentas hechas: lo arma app/server/utils/negocioLocales.ts una vez por foto. */
export interface PremisesDocument {
  generatedAt: string
  rows: PremiseRow[]
  kinds: KindSummary[]
  check: FoodPremisesSnapshot['check']
  excluded: FoodPremisesSnapshot['excluded']
}
export interface PremisesResponse {
  items: PremiseCard[]
  matched: number
  page: number
  perPage: number
  facets: PremisesFacets
  /** De la lista entera, sin importar los filtros. */
  total: { rent: number; sale: number }
  kinds: KindSummary[]
  check: FoodPremisesSnapshot['check'] | null
  excluded: FoodPremisesSnapshot['excluded'] | null
  generatedAt: string | null
  unavailable: boolean
}
/** Una página de la lista. Sin documento (`null`) la forma es la misma, vacía y `unavailable`. */
export function premisesList(
  document: PremisesDocument | null,
  query: PremisesQuery
): PremisesResponse {
  const rows = document?.rows ?? []
  const { found, facets } = search(rows, query)
  const page = pageWithinResults(query.pagina, found.length, PREMISES_PER_PAGE)
  const rent = rows.filter(({ op }) => op === 'alquiler').length
  return {
    items: found.slice((page - 1) * PREMISES_PER_PAGE, page * PREMISES_PER_PAGE).map(asCard),
    matched: found.length,
    page,
    perPage: PREMISES_PER_PAGE,
    facets: facets(),
    total: { rent, sale: rows.length - rent },
    kinds: document?.kinds ?? [],
    check: document?.check ?? null,
    excluded: document?.excluded ?? null,
    generatedAt: document?.generatedAt ?? null,
    unavailable: !document,
  }
}
export interface PremisesMapResponse {
  items: PremiseCard[]
  total: number
}
export function premisesMap(document: PremisesDocument, query: PremisesQuery): PremisesMapResponse {
  const { found } = search(document.rows, query)
  return { items: found.map(asCard), total: found.length }
}

/** Todo de un local, con las cuentas de un tipo de comida para seguirlas en el navegador. */
export interface PremiseDetail extends CasePrices {
  premise: PremiseRow
  economia: RubroEconomia
  zone: NicheZone
  cell: NicheCell
  /** Con lo que arranca la cuenta: el precio, el tamaño y las ventas de este local. */
  start: Partial<CaseSetup>
}

// ── En pantalla ────────────────────────────────────────────────────────────

export const premisePrice = ({ op, price }: Pick<ShopOffer, 'op' | 'price'>): string =>
  `${op === 'venta' ? 'US$' : '$'}\u00A0${price.toLocaleString('es-UY')}`

/** Se redondea a lo que sirve para comparar: «34.000 vecinos». */
export const roughCount = (value: number): string => {
  const step = value >= 10_000 ? 1000 : value >= 1000 ? 100 : 10
  return (Math.round(value / step) * step).toLocaleString('es-UY')
}
/** Por qué ese lugar: lo que más pesa de lo que hay alrededor y de lo que dice el aviso. */
export function premiseFacts(
  premise: Pick<FoodPremise, 'around' | 'food' | 'kitchen' | 'keyMoney' | 'zone'>
): { icon: string; text: string }[] {
  const { around, food, kitchen, keyMoney } = premise
  const facts = [
    kitchen === 'hecha' && { icon: 'mdi-stove', text: 'Ya fue de comida o tiene la cocina' },
    kitchen === 'apta' && { icon: 'mdi-stove', text: 'El aviso dice que sirve para comida' },
    keyMoney && { icon: 'mdi-key-outline', text: 'Piden una llave además del alquiler' },
    { icon: 'mdi-account-group-outline', text: `${roughCount(around.people)} vecinos a 1 km` },
    around.boardings !== null && {
      icon: 'mdi-bus',
      text: `${roughCount(around.boardings)} personas toman un ómnibus a 400 m por día`,
    },
    {
      icon: 'mdi-silverware-fork-knife',
      text: food === 1 ? '1 local de comida a 300 m' : `${food} locales de comida a 300 m`,
    },
    isSeasonal(premise) && {
      icon: 'mdi-beach',
      text: 'Vive del verano: preguntá cuánto vende en invierno',
    },
  ]
  return facts.filter(fact => typeof fact === 'object')
}

// ── En el mapa ─────────────────────────────────────────────────────────────

const PINS = [
  { least: 60, color: '#00796b', icon: 'mdi-silverware-fork-knife', label: '60 o más de cada 100' },
  { least: 50, color: '#5b8f3a', icon: 'mdi-silverware-fork-knife', label: '50 a 59' },
  { least: 40, color: '#b26a00', icon: 'mdi-silverware-fork-knife', label: '40 a 49' },
  { least: 0, color: '#8a5a52', icon: 'mdi-silverware-fork-knife', label: 'Menos de 40' },
] as const
/** De cada 100 locales así, cuántos cubrirían los costos y el sueldo del dueño. */
export const PREMISES_LEGEND = PINS.map(({ label, color, icon }) => ({ label, color, icon }))
export const premisePin = ({ id, name, zoneName, options, lat, lng }: PremiseCard): Branch => {
  const { color, icon, label } = PINS.find(({ least }) => options[0]!.chance >= least)!
  return {
    id,
    origin: 'locales-comida',
    name: `${name}, ${zoneName}`,
    icon,
    color,
    iconLabel: label,
    dept: '',
    locality: '',
    address: '',
    phone: '',
    hours: '',
    lat,
    lng,
    mapUrl: '',
    source: 'locales-comida',
  }
}
