// /paneles-solares-uruguay/equipos: paneles, inversores, baterías, kits y sistemas con instalación
// publicados en Mercado Libre y en tiendas solares uruguayas.
//
// Lo escribe `sync_solar.ts` (classes/solar/) en la APP DB: una fila por aviso que la banda de precios
// aceptó (`solarlistings`) y un documento por corrida (`solarmetas`). Son unos cientos de filas, así que
// la ruta las lee todas y este archivo filtra, cuenta y pagina en memoria: una sola definición de qué
// cumple cada filtro, sin una copia en consultas de Mongo.
//
// `app/utils` es un espacio de auto-import plano: todo lleva el prefijo `solarEquipment`/`SOLAR_EQ_`.
import { foldSearchText } from './bankosSearch'
import { multiFilterLabel, multiFilterLike, multiFilterList, multiFilterOf } from './multiFilter'
import { orderedRange } from './orderedRange'
import { directoryPage } from './pageWithinResults'
import { SOLAR_PATH, solarUsd, solarUsdRange } from './solarFormat'

export const SOLAR_EQ_PATH = `${SOLAR_PATH}/equipos`
/** Espejo de `SOLAR_META_KEY` en classes/solar/store.ts. */
export const SOLAR_EQ_META_ID = 'paneles-solares-equipos'
export const SOLAR_EQ_PER_PAGE = 24
/** Tope de filas que lee la ruta: varias veces lo que publica una corrida. */
export const SOLAR_EQ_MAX_ROWS = 2_000
/** Si la corrida no dice su ventana de frescura, la del job. */
export const SOLAR_EQ_FRESH_DAYS_FALLBACK = 3

// ── Forma pública ──────────────────────────────────────────────────────────

export const SOLAR_EQ_KINDS = ['panel', 'inversor', 'bateria', 'kit', 'instalado'] as const
export type SolarEquipmentKind = (typeof SOLAR_EQ_KINDS)[number]
export const SOLAR_EQ_SYSTEMS = ['ongrid', 'hibrido', 'offgrid'] as const
export type SolarEquipmentSystem = (typeof SOLAR_EQ_SYSTEMS)[number]

/** Una fila tal como la sirve la API (`SOLAR_EQ_PROJECTION`). */
export interface SolarEquipment {
  listingId: string
  kind: SolarEquipmentKind
  variantLabel: string
  condition: 'new' | 'used'
  source: 'store' | 'mercadolibre'
  sellerKey: string
  sellerName: string
  brand: string
  brandKey: string
  title: string
  url: string
  image: string | null
  price: number
  currency: 'UYU' | 'USD'
  priceUsd: number
  listPrice: number | null
  discountPct: number | null
  /** USD por watt (paneles), por kW (inversores) o por kWh (baterías). */
  unitUsd: number | null
  department: string | null
  freeShipping: boolean | null
  firstSeen: string
  system: SolarEquipmentSystem | null
  watts: number | null
  kw: number | null
  kwh: number | null
  volts: number | null
  chemistry: 'litio' | 'plomo' | null
  /** Lo que el VENDEDOR estima que genera el kit por mes. */
  kwhMonth: number | null
}

/** Los campos que viajan al navegador: nada de lo que el job guarda sólo para sí. */
export const SOLAR_EQ_PROJECTION: Readonly<Record<keyof SolarEquipment | '_id', 0 | 1>> =
  Object.freeze({
    _id: 0,
    listingId: 1,
    kind: 1,
    variantLabel: 1,
    condition: 1,
    source: 1,
    sellerKey: 1,
    sellerName: 1,
    brand: 1,
    brandKey: 1,
    title: 1,
    url: 1,
    image: 1,
    price: 1,
    currency: 1,
    priceUsd: 1,
    listPrice: 1,
    discountPct: 1,
    unitUsd: 1,
    department: 1,
    freeShipping: 1,
    firstSeen: 1,
    system: 1,
    watts: 1,
    kw: 1,
    kwh: 1,
    volts: 1,
    chemistry: 1,
    kwhMonth: 1,
  })

/** El precio pedido típico de cada tipo, en dólares y sólo de equipos nuevos. */
export interface SolarSummaryRow {
  kind: SolarEquipmentKind
  variant: string
  label: string
  medianUsd: number
  p25Usd: number
  p75Usd: number
  n: number
  unitUsd: number | null
}

/** El documento de la última corrida, tal como lo guarda el job. */
export interface SolarMetaDoc {
  key: string
  generatedAt: string
  usdUyu: number
  listings: number
  runs: Array<{ key: string; ok: boolean; listings: number; note?: string }>
  summary: SolarSummaryRow[]
  freshDays: number
}

/** Lo que la página necesita de la corrida: sin las notas internas de cada fuente. */
export type SolarEquipmentCoverage = Pick<SolarMetaDoc, 'generatedAt' | 'listings' | 'summary'> & {
  runs: Array<{ key: string; ok: boolean; listings: number }>
}

export function solarEquipmentCoverage(meta: SolarMetaDoc | null): SolarEquipmentCoverage | null {
  if (!meta) return null
  return {
    generatedAt: meta.generatedAt,
    listings: meta.listings,
    summary: meta.summary ?? [],
    runs: (meta.runs ?? []).map(run => ({ key: run.key, ok: run.ok, listings: run.listings })),
  }
}

/** El nombre de cada fuente que lee la corrida (`runs[].key`). Espejo de classes/retail/stores.ts. */
export const SOLAR_EQ_RUN_NAMES: Readonly<Record<string, string>> = Object.freeze({
  mercadolibre: 'Mercado Libre',
  nexolar: 'Nexolar',
  renergy: 'Renergy',
  tgc: 'TGC',
  tiempoaltiempo: 'Tiempo al Tiempo',
  tiendasolar: 'Tienda Solar',
  terko: 'Terko',
  abitecnologia: 'ABI Tecnología',
})

// ── Vocabulario ────────────────────────────────────────────────────────────

export const SOLAR_EQ_KIND_LABEL: Readonly<Record<SolarEquipmentKind, string>> = Object.freeze({
  panel: 'Panel solar',
  inversor: 'Inversor',
  bateria: 'Batería',
  kit: 'Kit sin instalación',
  instalado: 'Sistema con instalación',
})
export const SOLAR_EQ_KIND_PLURAL: Readonly<Record<SolarEquipmentKind, string>> = Object.freeze({
  panel: 'Paneles solares',
  inversor: 'Inversores',
  bateria: 'Baterías',
  kit: 'Kits sin instalación',
  instalado: 'Sistemas con instalación',
})
export const SOLAR_EQ_KIND_ICON: Readonly<Record<SolarEquipmentKind, string>> = Object.freeze({
  panel: 'mdi-solar-panel',
  inversor: 'mdi-current-ac',
  bateria: 'mdi-battery-high',
  kit: 'mdi-solar-power-variant-outline',
  instalado: 'mdi-home-lightning-bolt-outline',
})
export const SOLAR_EQ_SYSTEM_LABEL: Readonly<Record<SolarEquipmentSystem, string>> = Object.freeze({
  ongrid: 'Conectado a la red',
  hibrido: 'Híbrido',
  offgrid: 'Aislado (off grid)',
})
const UNIT: Readonly<Partial<Record<SolarEquipmentKind, string>>> = Object.freeze({
  panel: 'W',
  inversor: 'kW',
  bateria: 'kWh',
})

export type SolarEquipmentSort = 'precio_asc' | 'precio_desc' | 'unidad' | 'recientes'
export const SOLAR_EQ_DEFAULT_SORT: SolarEquipmentSort = 'precio_asc'
export const SOLAR_EQ_SORT_ITEMS: ReadonlyArray<{
  title: string
  value: SolarEquipmentSort
  short: string
}> = Object.freeze([
  { title: 'Menor precio', value: 'precio_asc', short: 'Menor precio' },
  { title: 'Mayor precio', value: 'precio_desc', short: 'Mayor precio' },
  { title: 'Menor precio por W, kW o kWh', value: 'unidad', short: 'Precio por unidad' },
  { title: 'Más recientes', value: 'recientes', short: 'Más recientes' },
])

/** Lo que puede viajar a la medición: opciones de una lista fija, nunca marca, texto ni precio. */
export const SOLAR_EQ_TRACKED_VALUES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  tipo: SOLAR_EQ_KINDS,
  sistema: SOLAR_EQ_SYSTEMS,
  vende: Object.keys(SOLAR_EQ_RUN_NAMES),
})
export const SOLAR_EQ_TRACKED_SORTS: readonly string[] = SOLAR_EQ_SORT_ITEMS.map(item => item.value)

// ── Consulta ───────────────────────────────────────────────────────────────

/** `tipo`, `sistema`, `marca` y `vende` aceptan varias opciones separadas por coma. */
export interface SolarEquipmentQuery {
  q: string
  tipo: string
  sistema: string
  marca: string
  vende: string
  precioMinUsd: number | null
  precioMaxUsd: number | null
  orden: SolarEquipmentSort
  pagina: number
}
export type SolarEquipmentQueryKey = keyof SolarEquipmentQuery

const text = (value: unknown, max: number): string => {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' ? raw.trim().slice(0, max) : ''
}
const positive = (value: unknown): number | null => {
  const raw = Number(text(value, 12).replace(/[.\s]/g, '').replace(',', '.'))
  return Number.isFinite(raw) && raw > 0 ? Math.min(Math.round(raw), 1_000_000) : null
}
const SLUG = /^[\p{L}\p{N} .&+:_-]{1,60}$/u

export function solarEquipmentNormalize(raw: Record<string, unknown>): SolarEquipmentQuery {
  const [precioMinUsd, precioMaxUsd] = orderedRange(
    positive(raw.precioMinUsd),
    positive(raw.precioMaxUsd)
  )
  const orden = text(raw.orden, 16) as SolarEquipmentSort
  return {
    q: text(raw.q, 80),
    tipo: multiFilterOf(raw.tipo, SOLAR_EQ_KINDS),
    sistema: multiFilterOf(raw.sistema, SOLAR_EQ_SYSTEMS),
    marca: multiFilterLike(raw.marca, SLUG, true),
    vende: multiFilterOf(raw.vende, Object.keys(SOLAR_EQ_RUN_NAMES)),
    precioMinUsd,
    precioMaxUsd,
    orden: SOLAR_EQ_SORT_ITEMS.some(item => item.value === orden) ? orden : SOLAR_EQ_DEFAULT_SORT,
    pagina: directoryPage(raw.pagina),
  }
}

/** La consulta como parámetros de URL: sólo lo que difiere de la vista por defecto. */
export function solarEquipmentParams(query: SolarEquipmentQuery): Record<string, string> {
  const params: Record<string, string> = {}
  for (const name of ['q', 'tipo', 'sistema', 'marca', 'vende'] as const)
    if (query[name]) params[name] = query[name]
  for (const name of ['precioMinUsd', 'precioMaxUsd'] as const)
    if (query[name] != null) params[name] = String(query[name])
  if (query.orden !== SOLAR_EQ_DEFAULT_SORT) params.orden = query.orden
  if (query.pagina > 1) params.pagina = String(query.pagina)
  return params
}

/** Los filtros puestos, sin el orden ni la página. Cero = la vista que se indexa. */
export const solarEquipmentFilterCount = (query: SolarEquipmentQuery): number =>
  Object.keys(solarEquipmentParams({ ...query, pagina: 1 })).filter(name => name !== 'orden').length

const EMPTY_QUERY = solarEquipmentNormalize({})

/** Saca uno o varios filtros sin tocar el resto (los chips). Siempre vuelve a la página 1. */
export function solarEquipmentWithout(
  query: SolarEquipmentQuery,
  keys: readonly SolarEquipmentQueryKey[]
): SolarEquipmentQuery {
  const reset = Object.fromEntries(keys.map(key => [key, EMPTY_QUERY[key]]))
  return { ...query, ...reset, pagina: 1 }
}

// ── Etiquetas ──────────────────────────────────────────────────────────────

const decimal = (value: number, digits = 1) =>
  value.toLocaleString('es-UY', { maximumFractionDigits: digits })

export function solarEquipmentPrice(row: Pick<SolarEquipment, 'price' | 'currency' | 'priceUsd'>): {
  main: string
  usd: string | null
} {
  if (row.currency === 'USD') return { main: solarUsd(row.price), usd: null }
  return {
    main: `$\u00A0${Math.round(row.price).toLocaleString('es-UY')}`,
    usd: `unos ${solarUsd(row.priceUsd)}`,
  }
}

/** «US$ 0,34 por W»: lo que compara dos tamaños distintos de la misma cosa. */
export function solarEquipmentUnit(row: Pick<SolarEquipment, 'kind' | 'unitUsd'>): string | null {
  const unit = UNIT[row.kind]
  if (row.unitUsd == null || !unit) return null
  const value = row.unitUsd.toLocaleString('es-UY', {
    minimumFractionDigits: unit === 'W' ? 2 : 0,
    maximumFractionDigits: unit === 'W' ? 2 : 0,
  })
  return `US$\u00A0${value} por ${unit}`
}

/** Lo que dice el título del aviso, en el orden en que se compara: tamaño, tipo, lo demás. */
export function solarEquipmentSpecs(row: SolarEquipment): string[] {
  const chips: string[] = []
  if (row.watts) chips.push(`${row.watts} W`)
  if (row.kw) chips.push(`${decimal(row.kw, 2)} kW`)
  if (row.kwh) chips.push(`${row.kind === 'bateria' ? '' : 'Batería '}${decimal(row.kwh)} kWh`)
  if (row.volts) chips.push(`${row.volts} V`)
  if (row.chemistry) chips.push(row.chemistry === 'litio' ? 'Litio' : 'Gel o AGM')
  if (row.system) chips.push(SOLAR_EQ_SYSTEM_LABEL[row.system])
  if (row.kwhMonth) chips.push(`${row.kwhMonth.toLocaleString('es-UY')} kWh/mes según el aviso`)
  return chips
}

export const solarEquipmentSeller = (row: Pick<SolarEquipment, 'source' | 'sellerName'>): string =>
  row.source === 'store' ? row.sellerName : 'Mercado Libre'

export function solarEquipmentDate(value: string | null | undefined): string {
  const date = new Date(value ?? '')
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('es-UY', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Montevideo',
  })
}

// ── Filtro ─────────────────────────────────────────────────────────────────

/** La clave de «Quién vende»: cada tienda por separado; Mercado Libre, una sola. */
const sellerOf = (row: SolarEquipment) => (row.source === 'store' ? row.sellerKey : 'mercadolibre')
const within = (chosen: string, value: string | null) =>
  !chosen || (value != null && multiFilterList(chosen).includes(value))

export function solarEquipmentMatches(row: SolarEquipment, query: SolarEquipmentQuery): boolean {
  if (!within(query.tipo, row.kind)) return false
  if (!within(query.sistema, row.system)) return false
  if (!within(query.marca, row.brandKey || null)) return false
  if (!within(query.vende, sellerOf(row))) return false
  if (query.precioMinUsd != null && row.priceUsd < query.precioMinUsd) return false
  if (query.precioMaxUsd != null && row.priceUsd > query.precioMaxUsd) return false
  // El orden por unidad sólo tiene sentido entre los que la tienen.
  if (query.orden === 'unidad' && row.unitUsd == null) return false
  const haystack = foldSearchText(`${row.title} ${row.brand}`)
  return foldSearchText(query.q)
    .split(' ')
    .every(word => haystack.includes(word))
}

/** El desempate por `listingId` hace estable la paginación. */
function compare(orden: SolarEquipmentSort) {
  return (a: SolarEquipment, b: SolarEquipment): number => {
    const tie = a.priceUsd - b.priceUsd || a.listingId.localeCompare(b.listingId)
    if (orden === 'precio_desc') return b.priceUsd - a.priceUsd || tie
    if (orden === 'recientes') return b.firstSeen.localeCompare(a.firstSeen) || tie
    if (orden === 'unidad') {
      // Un panel se mide en W y un inversor en kW: primero se agrupa por tipo, después se compara.
      const kinds = SOLAR_EQ_KINDS.indexOf(a.kind) - SOLAR_EQ_KINDS.indexOf(b.kind)
      return kinds || a.unitUsd! - b.unitUsd! || tie
    }
    return tie
  }
}

// ── Facetas y respuesta ────────────────────────────────────────────────────

/** La forma que pide `DirectoryManySelect`: `title` con el conteo en la lista, `label` en la ficha. */
export interface SolarEquipmentFacet {
  value: string
  label: string
  title: string
}
export type SolarEquipmentFacets = Record<
  'tipo' | 'sistema' | 'marca' | 'vende',
  SolarEquipmentFacet[]
>

const FACETS: Readonly<
  Record<
    keyof SolarEquipmentFacets,
    { value: (row: SolarEquipment) => string | null; label: (row: SolarEquipment) => string }
  >
> = Object.freeze({
  tipo: { value: row => row.kind, label: row => SOLAR_EQ_KIND_PLURAL[row.kind] },
  sistema: {
    value: row => row.system,
    label: row => (row.system ? SOLAR_EQ_SYSTEM_LABEL[row.system] : ''),
  },
  marca: { value: row => row.brandKey || null, label: row => row.brand },
  vende: {
    value: sellerOf,
    label: row => SOLAR_EQ_RUN_NAMES[sellerOf(row)] ?? row.sellerName,
  },
})

/** Cada opción con cuántos avisos quedarían: se cuenta con todos los filtros menos el suyo. */
function facetOf(
  rows: readonly SolarEquipment[],
  query: SolarEquipmentQuery,
  name: keyof SolarEquipmentFacets
): SolarEquipmentFacet[] {
  const { value, label } = FACETS[name]
  const relaxed = { ...query, [name]: '' }
  const found = new Map<string, { label: string; count: number }>()
  for (const row of rows) {
    const at = value(row)
    if (!at || !solarEquipmentMatches(row, relaxed)) continue
    const option = found.get(at) ?? { label: label(row), count: 0 }
    option.count += 1
    found.set(at, option)
  }
  return [...found]
    .sort(([, a], [, b]) => b.count - a.count || a.label.localeCompare(b.label, 'es'))
    .map(([at, option]) => ({
      value: at,
      label: option.label,
      title: `${option.label} (${option.count})`,
    }))
}

export interface SolarEquipmentResponse {
  status: 'ok' | 'preparing' | 'unavailable'
  total: number
  page: number
  perPage: number
  items: SolarEquipment[]
  facets: SolarEquipmentFacets
  coverage: SolarEquipmentCoverage | null
}

export function solarEquipmentEmpty(
  query: Pick<SolarEquipmentQuery, 'pagina'>,
  status: SolarEquipmentResponse['status']
): SolarEquipmentResponse {
  return {
    status,
    total: 0,
    page: query.pagina,
    perPage: SOLAR_EQ_PER_PAGE,
    items: [],
    facets: { tipo: [], sistema: [], marca: [], vende: [] },
    coverage: null,
  }
}

/** Las filas vigentes: vistas en la ventana de la corrida y nunca un precio sospechoso. */
export function solarEquipmentFresh(today: string, freshDays: number): Record<string, unknown> {
  const since = new Date(Date.parse(`${today}T12:00:00Z`) - freshDays * 86_400_000)
  return { lastSeen: { $gte: since.toISOString().slice(0, 10) }, suspect: false }
}

export function solarEquipmentList(
  rows: readonly SolarEquipment[],
  meta: SolarMetaDoc | null,
  query: SolarEquipmentQuery
): SolarEquipmentResponse {
  const matched = rows.filter(row => solarEquipmentMatches(row, query)).sort(compare(query.orden))
  const start = (query.pagina - 1) * SOLAR_EQ_PER_PAGE
  return {
    status: meta ? 'ok' : 'preparing',
    total: matched.length,
    page: query.pagina,
    perPage: SOLAR_EQ_PER_PAGE,
    items: matched.slice(start, start + SOLAR_EQ_PER_PAGE),
    facets: {
      tipo: facetOf(rows, query, 'tipo'),
      sistema: facetOf(rows, query, 'sistema'),
      marca: facetOf(rows, query, 'marca'),
      vende: facetOf(rows, query, 'vende'),
    },
    coverage: solarEquipmentCoverage(meta),
  }
}

// ── Chips ──────────────────────────────────────────────────────────────────

export interface SolarEquipmentChip {
  key: string
  keys: SolarEquipmentQueryKey[]
  label: string
}

/** Los filtros activos, en el orden de la columna. */
export function solarEquipmentChips(
  query: SolarEquipmentQuery,
  facets: SolarEquipmentFacets
): SolarEquipmentChip[] {
  const chips: SolarEquipmentChip[] = []
  const add = (keys: SolarEquipmentQueryKey[], label: string) =>
    chips.push({ key: keys.join('+'), keys, label })
  const named = (name: 'marca' | 'vende') => (value: string) =>
    facets[name].find(facet => facet.value === value)?.label ?? SOLAR_EQ_RUN_NAMES[value] ?? value
  if (query.q) add(['q'], `"${query.q}"`)
  if (query.tipo)
    add(
      ['tipo'],
      multiFilterLabel(query.tipo, value => SOLAR_EQ_KIND_PLURAL[value as SolarEquipmentKind])
    )
  if (query.sistema)
    add(
      ['sistema'],
      multiFilterLabel(query.sistema, value => SOLAR_EQ_SYSTEM_LABEL[value as SolarEquipmentSystem])
    )
  if (query.marca) add(['marca'], multiFilterLabel(query.marca, named('marca')))
  if (query.vende) add(['vende'], multiFilterLabel(query.vende, named('vende')))
  const { precioMinUsd: min, precioMaxUsd: max } = query
  if (min != null && max != null) add(['precioMinUsd', 'precioMaxUsd'], solarUsdRange(min, max))
  else if (min != null) add(['precioMinUsd'], `Desde ${solarUsd(min)}`)
  else if (max != null) add(['precioMaxUsd'], `Hasta ${solarUsd(max)}`)
  return chips
}

// ── Lo que dicen los datos ─────────────────────────────────────────────────

/** Las filas de «Cuánto se pide hoy», sólo las que tienen avisos suficientes. */
export function solarEquipmentPriceRows(coverage: SolarEquipmentCoverage | null) {
  return (coverage?.summary ?? []).map(row => ({
    key: `${row.kind}-${row.variant}`,
    kind: row.kind,
    label: row.label,
    median: solarUsd(row.medianUsd),
    range: solarUsdRange(row.p25Usd, row.p75Usd),
    unit: solarEquipmentUnit(row) ?? 'No se compara así',
    n: row.n,
  }))
}

/** «¿Cuánto sale un panel solar?», escrita con la última corrida; sin ella, la regla y no un número. */
export function solarEquipmentPriceAnswer(coverage: SolarEquipmentCoverage | null): string {
  const panels = (coverage?.summary ?? []).filter(row => row.kind === 'panel')
  if (!panels.length)
    return 'Depende de la potencia: conviene comparar el precio por watt y no el del panel. Cuando el relevamiento diario tenga suficientes avisos, acá va a estar el precio de cada tamaño.'
  const parts = panels.map(row => {
    const unit = solarEquipmentUnit(row)
    const size = row.label.replace(/^Panel /, '')
    return `${solarUsd(row.medianUsd)}${unit ? ` (${unit})` : ''} si es ${size}`
  })
  const date = solarEquipmentDate(coverage?.generatedAt)
  return `Según los avisos vigentes${date ? ` al ${date}` : ''}, el precio del medio de un panel nuevo es ${parts.join('; ')}. Es el panel solo: faltan el inversor, la estructura y la instalación.`
}
