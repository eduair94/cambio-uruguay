// El tablero de precios con motivo: /autos-chocados-y-con-deuda-uruguay.
//
// Todo lo que se afirma acá de un auto lo afirma su propio aviso, y se publica con la cita al lado.
// El sitio no dictamina que un auto esté chocado ni que tenga deuda: muestra dónde lo dice el
// vendedor y cuánto menos pide que los mismos autos que no dicen nada.
import {
  carSubjectMatches,
  carSubjectOrder,
  normalizeCarSubjectFilters,
  type CarSubjectFilters,
} from './cars'
import type {
  PublicCarRiskCategory,
  PublicCarRiskItem,
  PublicCarRiskSeverity,
  PublicCarRiskSnapshot,
} from './carsPublic'
import { directoryPage } from './pageWithinResults'

export const CAR_RISKS_PATH = '/autos-chocados-y-con-deuda-uruguay'
export const CAR_RISKS_PER_PAGE = 20
/** Un aviso que nadie vuelve a ver en cuatro días sale del tablero aunque el job no haya corrido. */
export const CAR_RISK_FRESH_DAYS = 4

export const CAR_RISK_CATEGORIES: readonly PublicCarRiskCategory[] = [
  'deuda',
  'papeles',
  'siniestro',
  'recupero',
  'mecanica',
  'reparaciones',
  'chapa_extranjera',
  'uso_intensivo',
]

export interface CarRiskGuideEntry {
  label: string
  /** Qué implica para quien compra, en una línea. */
  meaning: string
  /** Qué hay que pedir antes de señar. */
  check: string
}

/**
 * Lo verificable de cada categoría. Las dos fuentes citadas se abrieron el 2026-09-18:
 * sucive.gub.uy (consulta de deuda y certificado) y la Dirección General de Registros del MEC.
 */
export const CAR_RISK_GUIDE: Record<PublicCarRiskCategory, CarRiskGuideEntry> = {
  deuda: {
    label: 'Deuda, prenda o embargo',
    meaning:
      'La patente impaga va con el vehículo, no con la persona: la hereda quien lo compra. Una prenda o un embargo bloquean la transferencia hasta que se levanten.',
    check:
      'Pedí el certificado del SUCIVE con la matrícula y, antes de señar, el certificado registral que pide la escribanía en la Dirección General de Registros.',
  },
  papeles: {
    label: 'Falta un papel para transferir',
    meaning:
      'Con libreta pero sin título no se puede transferir; con matrículas entregadas hay que reempadronar antes de volver a circular; una sucesión sin terminar no vende.',
    check:
      'Pedí título y libreta a nombre de quien vende. Si es sucesión, el certificado de resultancias de autos; si las matrículas están entregadas, preguntá en qué intendencia y cuánto sale reempadronar.',
  },
  siniestro: {
    label: 'Chocado, granizado o inundado',
    meaning:
      'El precio ya tiene adentro una reparación que todavía no se hizo, y no todos los daños se ven en las fotos.',
    check:
      'Llevalo a un taller de confianza antes de señar: chasis, airbags y si el número de chasis y motor coinciden con los papeles.',
  },
  recupero: {
    label: 'Recuperado de seguro',
    meaning:
      'Viene de un siniestro o de un robo que la aseguradora dio por perdido y después vendió. Es legal, y es otro mercado.',
    check:
      'Preguntá al seguro y al banco antes de comprar: no todos aceptan asegurar o financiar un auto con ese historial.',
  },
  mecanica: {
    label: 'No anda o se vende por partes',
    meaning: 'No es un auto usado barato: es un auto que hoy no circula, o directamente repuestos.',
    check:
      'Sacá la cuenta del arreglo con un mecánico antes de ofertar, y confirmá que se pueda transferir igual.',
  },
  reparaciones: {
    label: 'Tiene arreglos pendientes',
    meaning:
      'El auto anda, pero quien vende avisa algo roto o por arreglar: el aire que no enfría, la distribución por hacer, una marcha que no entra. El precio ya lo tiene en cuenta y el arreglo lo pagás vos.',
    check:
      'Pedí presupuesto del arreglo en un taller antes de ofertar, y preguntá si es lo único: lo que el aviso nombra no siempre es todo.',
  },
  chapa_extranjera: {
    label: 'Chapa extranjera',
    meaning:
      'Un auto empadronado afuera no circula acá como uno uruguayo: hay que importarlo y empadronarlo, y eso cuesta.',
    check: 'Averiguá el costo del trámite completo antes de mirar el precio del aviso.',
  },
  uso_intensivo: {
    label: 'Ex taxi, remise o flota',
    meaning:
      'Mismo año y kilómetros parecidos, pero un uso mucho más duro: motor, embrague y suspensión trabajaron el doble.',
    check: 'Pedí el historial de service y revisá tren delantero, embrague y caja con un mecánico.',
  },
}

/** Un dibujo por motivo, junto a su rótulo en la ficha. */
export const CAR_RISK_ICONS: Record<PublicCarRiskCategory, string> = {
  deuda: 'mdi-cash-lock',
  papeles: 'mdi-file-document-alert-outline',
  siniestro: 'mdi-car-emergency',
  recupero: 'mdi-shield-car',
  mecanica: 'mdi-engine-off-outline',
  reparaciones: 'mdi-wrench-outline',
  chapa_extranjera: 'mdi-card-text-outline',
  uso_intensivo: 'mdi-taxi',
}

export const CAR_RISK_SEVERITY_LABELS: Record<PublicCarRiskSeverity, string> = {
  alta: 'Cambia lo que estás comprando',
  media: 'Para tener en cuenta',
}

/** Orden de la lista: por defecto, la diferencia contra los mismos autos que no declaran nada. */
export const CAR_RISK_SORTS = [
  'gap',
  'price_asc',
  'year_desc',
  'km_asc',
  'consumption_asc',
] as const
export type CarRiskSort = (typeof CAR_RISK_SORTS)[number]

/** Los mismos filtros sobre el aviso que oportunidades (`CarSubjectFilters`), más los propios. */
export interface CarRiskQuery extends CarSubjectFilters {
  category: PublicCarRiskCategory | ''
  brand: string
  /** Sólo los que tienen descuento medido contra la cohorte limpia. */
  measured: boolean
  sort: CarRiskSort
  page: number
}

export interface CarRiskFacet {
  slug: string
  name: string
  count: number
}

export interface CarRisksResponse {
  generatedAt: string
  usdUyu: number
  stats: PublicCarRiskSnapshot['stats']
  categories: PublicCarRiskSnapshot['categories']
  total: number
  page: number
  perPage: number
  items: PublicCarRiskItem[]
  brands: CarRiskFacet[]
}

const slug = (value: unknown): string =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 40)

export function normalizeCarRiskQuery(input: Record<string, unknown>): CarRiskQuery {
  const category = CAR_RISK_CATEGORIES.find(name => name === input.category)
  const sort = CAR_RISK_SORTS.find(name => name === input.sort)
  return {
    category: category ?? '',
    brand: slug(input.brand),
    ...normalizeCarSubjectFilters(input),
    measured: input.measured === '1' || input.measured === true || input.measured === 'true',
    sort: sort ?? 'gap',
    page: directoryPage(input.page),
  }
}

export function carRiskQueryParams(query: CarRiskQuery): Record<string, string> {
  const params: Record<string, string> = {}
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === false) continue
    if ((key === 'page' && value === 1) || (key === 'sort' && value === 'gap')) continue
    // Una lista vacía (`fuel: []`) da '' y no viaja.
    const text = value === true ? '1' : String(value)
    if (text) params[key] = text
  }
  return params
}

function riskOrder(sort: CarRiskSort, a: PublicCarRiskItem, b: PublicCarRiskItem): number {
  const byGap =
    (b.gap ?? -1) - (a.gap ?? -1) ||
    (a.severity === b.severity ? 0 : a.severity === 'alta' ? -1 : 1)
  if (sort === 'gap') return byGap
  return carSubjectOrder(sort, a.subject, b.subject) || byGap
}

export function queryCarRisks(
  snapshot: PublicCarRiskSnapshot,
  input: Record<string, unknown>,
  now = new Date()
): CarRisksResponse {
  const query = normalizeCarRiskQuery(input)
  const cutoff = now.getTime() - CAR_RISK_FRESH_DAYS * 86_400_000
  // Igual que en oportunidades: la API retira lo viejo sola, para que un job caído no deje
  // publicados avisos que ya no existen.
  const fresh = snapshot.items.filter(entry => Date.parse(entry.subject.lastSeen) >= cutoff)
  const brands = new Map<string, CarRiskFacet>()
  for (const entry of fresh) {
    const facet = brands.get(entry.subject.brandSlug) ?? {
      slug: entry.subject.brandSlug,
      name: entry.subject.brand,
      count: 0,
    }
    facet.count++
    brands.set(facet.slug, facet)
  }
  const filtered = fresh
    .filter(entry => !query.category || entry.risks.some(risk => risk.category === query.category))
    .filter(entry => !query.brand || entry.subject.brandSlug === query.brand)
    .filter(entry => !query.measured || entry.gap !== null)
    .filter(entry => carSubjectMatches(entry.subject, query))
    .sort((a, b) => riskOrder(query.sort, a, b) || a.subject.key.localeCompare(b.subject.key))
  const start = (query.page - 1) * CAR_RISKS_PER_PAGE
  return {
    generatedAt: snapshot.generatedAt,
    usdUyu: snapshot.usdUyu,
    stats: snapshot.stats,
    categories: snapshot.categories,
    total: filtered.length,
    page: query.page,
    perPage: CAR_RISKS_PER_PAGE,
    items: filtered.slice(start, start + CAR_RISKS_PER_PAGE),
    brands: [...brands.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  }
}

/**
 * "23 % más barato" / "2 % más caro", nunca un número cuando no se pudo medir.
 *
 * La primera versión escribía `−${gap}` dando por hecho que declarar algo abarata. No siempre: los
 * avisos que declaran papeles pendientes piden ~2 % MÁS que los que no declaran nada, y el signo
 * fijo imprimía "−-2 %" en la página.
 */
export const formatCarRiskGap = (gap: number | null): string => {
  if (gap === null) return 'sin comparables'
  const percent = Math.round(Math.abs(gap) * 100)
  if (percent === 0) return 'igual precio'
  return gap > 0 ? `${percent} % más barato` : `${percent} % más caro`
}

/** El 50 % central de la categoría, y si cruza el cero la diferencia no es clara. */
export const formatCarRiskRange = (p25: number | null, p75: number | null): string => {
  if (p25 === null || p75 === null) return 'sin comparables'
  if (p25 <= 0 && p75 >= 0) return 'sin diferencia clara'
  const direction = p25 > 0 ? 'más barato' : 'más caro'
  const low = Math.round(Math.abs(p25) * 100)
  const high = Math.round(Math.abs(p75) * 100)
  return `de ${Math.min(low, high)} % a ${Math.max(low, high)} % ${direction}`
}
