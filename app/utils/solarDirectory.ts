// Directorio de empresas de energía solar fotovoltaica (/paneles-solares-uruguay). Relevado a mano:
// cada empresa, precio y servicio sale de una página pública y lleva su dirección y la fecha en que
// se leyó. Las reglas de publicación están en docs/app/PANELES_SOLARES.md; las que se pueden
// comprobar sobre los datos, en tests/unit/solarDirectory.test.ts.
import { foldSearchText } from './bankosSearch'
import type { DirectoryContact } from './contactHref'
import { EMPRENDIMIENTO_DEPARTAMENTOS } from './emprendimientos'
import { multiFilterLabel, multiFilterList, multiFilterOf } from './multiFilter'
import snapshot from './solarDirectoryData.json'

export const SOLAR_PATH = '/paneles-solares-uruguay'
export const SOLAR_REVIEWED = '2026-12-21'
/** El registro público de UTE. Que una empresa no figure no dice nada: puede estar a nombre de su técnico. */
export const SOLAR_UTE_LIST = 'https://portal.ute.com.uy/firmas-y-tecnicos-instaladores/listado'
export const SOLAR_LISTING_URL: Record<SolarListing['registry'], string> = {
  ute: SOLAR_UTE_LIST,
  'miem-2021':
    'https://web.archive.org/web/20220619034134/https://www.energiasolar.gub.uy/images/Fotovoltaica/Proveedores/Proveedores%20Solar%20Fotovoltaica%20-%20Mayo%202021.csv',
  auder: 'https://www.auder.org.uy/',
}
export const SOLAR_UTE_RULES =
  'https://portal.ute.com.uy/clientes/soluciones-para-empresas/microgeneracion'

/**
 * Otras herramientas del sitio sobre energía solar, que la página muestra en «En esta página».
 */
export const SOLAR_RELATED_TOOLS: readonly { label: string; to: string }[] = [
  { label: 'Calculadora de paneles solares', to: '/herramientas/calculadora-paneles-solares' },
  {
    label: 'Cuándo convienen los paneles solares',
    to: '/guias/conviene-poner-paneles-solares-uruguay',
  },
]

export const SOLAR_AUDIENCES = [
  { id: 'residencial', label: 'Casas' },
  { id: 'empresas', label: 'Empresas' },
  { id: 'agro', label: 'Campo' },
] as const
export type SolarAudience = (typeof SOLAR_AUDIENCES)[number]['id']

export const SOLAR_SERVICES = [
  { id: 'con-red', label: 'Conectado a UTE' },
  { id: 'hibrido', label: 'Híbrido con baterías' },
  { id: 'sin-red', label: 'Sin red' },
  { id: 'baterias', label: 'Baterías' },
  { id: 'bombeo', label: 'Bombeo de agua' },
  { id: 'cargadores', label: 'Cargadores para autos' },
  { id: 'mantenimiento', label: 'Mantenimiento' },
  { id: 'tramite-ute', label: 'Trámite ante UTE' },
] as const
export type SolarService = (typeof SOLAR_SERVICES)[number]['id']

export const SOLAR_KINDS = [
  { id: 'instaladora', label: 'Instala' },
  { id: 'equipos', label: 'Vende equipos' },
] as const
export type SolarKind = (typeof SOLAR_KINDS)[number]['id']

export type SolarVat = 'incluido' | 'mas-iva' | 'sin-aclarar'
export const SOLAR_VAT_LABEL: Record<SolarVat, string> = {
  incluido: 'IVA incluido',
  'mas-iva': 'más IVA',
  'sin-aclarar': 'no aclara el IVA',
}

/** Un listado público donde figura la empresa. Sólo se guardan apariciones, nunca ausencias. */
export interface SolarListing {
  registry: 'ute' | 'miem-2021' | 'auder'
  as: string | null
  departments: string[]
}
export interface SolarCompany {
  id: string
  name: string
  legalName: string | null
  kind: SolarKind
  website: string
  base: string | null
  address: string | null
  /** Dice trabajar en todo el país. */
  nationwide: boolean
  /** Departamentos donde dice trabajar. */
  covers: string[]
  /** Departamentos donde muestra obras hechas. */
  works: string[]
  serves: SolarAudience[]
  does: SolarService[]
  brands: string[]
  publishesPrices: boolean
  pricesText: string | null
  warranty: string | null
  financing: string | null
  financingSource: string | null
  contacts: DirectoryContact[]
  note: string | null
  listed: SolarListing[]
  sources: string[]
  checkedAt: string
}
/** Un sistema completo con precio publicado. */
export interface SolarSystem {
  id: string
  /** `null`: un aviso de Mercado Libre cuyo vendedor no está en el directorio. */
  companyId: string | null
  product: string
  min: number
  max: number
  /** El vendedor publica «desde». */
  from: boolean
  currency: string
  vat: SolarVat
  /** `false` es «no lo dice», no «no lo incluye». */
  installed: boolean
  uteProcess: boolean
  /** Entra en el rango de USD por kWp: instalado, de 3 a 6 kWp y con potencia publicada. */
  band3to6: boolean
  usdPerKwp: { min: number; max: number } | null
  kwpBasis: string | null
  note: string | null
  url: string
  checkedAt: string
}
/** Un kit de equipos sin instalación: nunca se compara con un sistema instalado. */
export interface SolarKit {
  id: string
  companyId: string | null
  product: string
  type: 'con-red' | 'con-bateria' | 'sin-red'
  price: number
  currency: string
  vat: SolarVat
  note: string | null
  url: string
  checkedAt: string
}

const DATA = snapshot as unknown as {
  companies: SolarCompany[]
  systems: SolarSystem[]
  kits: SolarKit[]
}
export const SOLAR_COMPANIES: readonly SolarCompany[] = DATA.companies
export const SOLAR_SYSTEMS: readonly SolarSystem[] = DATA.systems
export const SOLAR_KITS: readonly SolarKit[] = DATA.kits

const COMPANY_BY_ID = new Map(SOLAR_COMPANIES.map(company => [company.id, company]))
export const solarSellerName = (companyId: string | null): string =>
  (companyId && COMPANY_BY_ID.get(companyId)?.name) || 'Vendedor de Mercado Libre'

// ---------------------------------------------------------------- precios

const USD = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
export const solarUsd = (amount: number): string => `US$\u00A0${USD.format(amount)}`
export const solarUsdRange = (min: number, max: number): string =>
  min === max ? solarUsd(min) : `${solarUsd(min)} a ${USD.format(max)}`
export const solarSystemPrice = (system: SolarSystem): string =>
  `${system.from ? 'Desde ' : ''}${solarUsdRange(system.min, system.max)}`

export interface SolarBandReference {
  min: number
  max: number
  /** Precios publicados que entran en el rango. */
  n: number
  sellers: number
  /** Los que dicen que el IVA está incluido. */
  withVat: number
}
/** El rango de USD por kWp instalado, sólo de 3 a 6 kWp. Es un mínimo y un máximo, no un promedio. */
export function solarBandReference(
  systems: readonly SolarSystem[] = SOLAR_SYSTEMS
): SolarBandReference | null {
  const rows = systems.filter(system => system.band3to6 && system.usdPerKwp)
  if (!rows.length) return null
  return {
    min: Math.min(...rows.map(row => row.usdPerKwp!.min)),
    max: Math.max(...rows.map(row => row.usdPerKwp!.max)),
    n: rows.length,
    sellers: new Set(rows.map(row => row.companyId ?? row.url)).size,
    withVat: rows.filter(row => row.vat === 'incluido').length,
  }
}

/** El sistema instalado más barato que publica la empresa: la cifra que va a la vista en su fila. */
export function solarCheapestInstalled(companyId: string): SolarSystem | null {
  return (
    SOLAR_SYSTEMS.filter(system => system.companyId === companyId && system.installed).sort(
      (a, b) => a.min - b.min
    )[0] ?? null
  )
}

// ---------------------------------------------------------------- filtros

export interface SolarState {
  q: string
  /** Varios valores van separados por coma (utils/multiFilter.ts). */
  departamento: string
  para: string
  hace: string
  tipo: string
  precios: boolean
  financiacion: boolean
  orden: 'precios' | 'nombre'
}
export const SOLAR_DEFAULT_STATE: Readonly<SolarState> = Object.freeze({
  q: '',
  departamento: '',
  para: '',
  hace: '',
  tipo: '',
  precios: false,
  financiacion: false,
  orden: 'precios',
})

const ids = (list: readonly { id: string }[]) => list.map(item => item.id)
const DEPARTMENT_SLUGS = EMPRENDIMIENTO_DEPARTAMENTOS.map(department => department.slug)

export function solarStateFromQuery(query: Record<string, unknown>): SolarState {
  const q = Array.isArray(query.q) ? query.q[0] : query.q
  return {
    q: typeof q === 'string' ? q.slice(0, 80) : '',
    departamento: multiFilterOf(query.departamento, DEPARTMENT_SLUGS),
    para: multiFilterOf(query.para, ids(SOLAR_AUDIENCES)),
    hace: multiFilterOf(query.hace, ids(SOLAR_SERVICES)),
    tipo: multiFilterOf(query.tipo, ids(SOLAR_KINDS)),
    precios: query.precios === '1',
    financiacion: query.financiacion === '1',
    orden: query.orden === 'nombre' ? 'nombre' : 'precios',
  }
}
export function solarQueryFromState(state: SolarState): Record<string, string> {
  const query: Record<string, string> = {}
  if (state.q.trim()) query.q = state.q.trim()
  for (const name of ['departamento', 'para', 'hace', 'tipo'] as const)
    if (state[name]) query[name] = state[name]
  if (state.precios) query.precios = '1'
  if (state.financiacion) query.financiacion = '1'
  if (state.orden !== 'precios') query.orden = state.orden
  return query
}

const departmentLabel = (slug: string): string =>
  EMPRENDIMIENTO_DEPARTAMENTOS.find(department => department.slug === slug)?.label ?? slug
export const solarDepartmentsLabel = (value: string): string =>
  multiFilterLabel(value, departmentLabel)

/** Por qué una empresa sale en un departamento, de lo más firme a lo más general. */
export type SolarPlaceReason = 'base' | 'cubre' | 'obra' | 'pais'
const PLACE_RANK: Record<SolarPlaceReason, number> = { base: 0, cubre: 1, obra: 2, pais: 3 }
export function solarPlaceReason(company: SolarCompany, slug: string): SolarPlaceReason | null {
  const label = departmentLabel(slug)
  if (company.base === label) return 'base'
  if (company.covers.includes(label)) return 'cubre'
  if (company.works.includes(label)) return 'obra'
  return company.nationwide ? 'pais' : null
}
function placeRank(company: SolarCompany, departments: readonly string[]): number | null {
  const ranks = departments
    .map(slug => solarPlaceReason(company, slug))
    .filter((reason): reason is SolarPlaceReason => reason !== null)
    .map(reason => PLACE_RANK[reason])
  return ranks.length ? Math.min(...ranks) : null
}

const SEARCH_TEXT = new Map(
  SOLAR_COMPANIES.map(company => [
    company.id,
    foldSearchText(
      [
        company.name,
        company.legalName,
        company.address,
        company.base,
        ...company.covers,
        ...company.works,
        ...company.brands,
      ]
        .filter(Boolean)
        .join(' ')
    ),
  ])
)
const anyOf = (value: string, has: readonly string[]): boolean =>
  !value || multiFilterList(value).some(item => has.includes(item))

/** Todos los filtros menos el departamento, que además ordena y cuenta aparte. */
function matchesBesidesPlace(company: SolarCompany, state: SolarState): boolean {
  const words = foldSearchText(state.q).split(' ').filter(Boolean)
  const text = SEARCH_TEXT.get(company.id) ?? ''
  return (
    words.every(word => text.includes(word)) &&
    anyOf(state.para, company.serves) &&
    anyOf(state.hace, company.does) &&
    anyOf(state.tipo, [company.kind]) &&
    (!state.precios || company.publishesPrices) &&
    (!state.financiacion || !!company.financing)
  )
}

export interface SolarResults {
  companies: SolarCompany[]
  /** Con filtro de departamento: las que quedaron afuera porque no dicen hasta dónde trabajan. */
  withoutCoverage: number
}
/** Primero quien publica el precio de un sistema instalado, después quien publica sólo equipos. */
const priceRank = (company: SolarCompany): number => {
  if (solarCheapestInstalled(company.id)) return 0
  return company.publishesPrices ? 1 : 2
}

export function solarResults(
  state: SolarState,
  companies: readonly SolarCompany[] = SOLAR_COMPANIES
): SolarResults {
  const departments = multiFilterList(state.departamento)
  const candidates = companies.filter(company => matchesBesidesPlace(company, state))
  const inPlace = departments.length
    ? candidates.filter(company => placeRank(company, departments) !== null)
    : candidates
  const byName = (a: SolarCompany, b: SolarCompany) => a.name.localeCompare(b.name, 'es')
  const sorted = [...inPlace].sort((a, b) => {
    if (state.orden === 'nombre') return byName(a, b)
    return (
      (placeRank(a, departments) ?? 0) - (placeRank(b, departments) ?? 0) ||
      priceRank(a) - priceRank(b) ||
      byName(a, b)
    )
  })
  return {
    companies: sorted,
    withoutCoverage: departments.length
      ? candidates.filter(
          company =>
            placeRank(company, departments) === null &&
            !company.nationwide &&
            !company.covers.length
        ).length
      : 0,
  }
}

/** Cuántas empresas tiene cada opción, sobre el directorio entero. */
export function solarFacetCounts() {
  const count = (test: (company: SolarCompany) => boolean) => SOLAR_COMPANIES.filter(test).length
  return {
    departamento: EMPRENDIMIENTO_DEPARTAMENTOS.map(({ slug, label }) => ({
      value: slug,
      label,
      title: `${label} (${count(company => solarPlaceReason(company, slug) !== null)})`,
    })),
    para: SOLAR_AUDIENCES.map(({ id, label }) => ({
      value: id,
      label,
      title: `${label} (${count(company => company.serves.includes(id))})`,
    })),
    hace: SOLAR_SERVICES.map(({ id, label }) => ({
      value: id,
      label,
      title: `${label} (${count(company => company.does.includes(id))})`,
    })),
    tipo: SOLAR_KINDS.map(({ id, label }) => ({
      value: id,
      label,
      title: `${label} (${count(company => company.kind === id)})`,
    })),
  }
}

// ---------------------------------------------------------------- textos

const LIST = new Intl.ListFormat('es', { type: 'conjunction' })
export const solarList = (items: readonly string[]): string => LIST.format(items)

/** Dónde trabaja, con las palabras de lo que se sabe: lo que dice cubrir y lo que muestra hecho. */
export function solarCoverageLine(company: SolarCompany): string | null {
  if (company.nationwide) return 'todo el país'
  return company.covers.length ? solarList(company.covers) : null
}

const listedDepartments = (listing: SolarListing): string =>
  listing.departments.length ? ` (${solarList(listing.departments)})` : ''
/** Una aparición en un listado público, dicha sin nombrar a la persona registrada. */
export function solarListingText(listing: SolarListing): string {
  if (listing.registry === 'ute')
    return listing.as
      ? `Registro de UTE: figura como ${listing.as}${listedDepartments(listing)}.`
      : `Registro de UTE: el correo de la empresa figura en una habilitación${listedDepartments(listing)}.`
  return listing.registry === 'miem-2021'
    ? 'Lista de proveedores del Ministerio de Industria de mayo de 2021.'
    : 'Socia de AUDER, la asociación de energías renovables.'
}
