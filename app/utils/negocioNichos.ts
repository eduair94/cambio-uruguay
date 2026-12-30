// /donde-abrir-un-negocio-uruguay: en qué zonas hay menos negocios de un rubro que los que sostienen las zonas parecidas.
// Lo calcula una vez por día `currency-negocios-nichos` (los tipos son espejo de classes/negocios/nichos/types.ts); acá se
// elige qué parte ve el lector. Cómo se calcula: docs/app/NICHOS_DE_NEGOCIOS.md.
import { NEGOCIO_RUBROS, type NegocioRubro, negocioRubro } from './negociosRubros'

export const NICHES_PATH = '/donde-abrir-un-negocio-uruguay'

export type NicheVerdict = 'hueco' | 'posible' | 'vecinos' | 'parejo' | 'lleno'
export interface NicheCell {
  rubro: string
  zone: string
  count: number
  expected: number
  score: number
  around: number | null
  far: number
  verdict: NicheVerdict
  blocked?: true
  hours: { known: number; saturday: number; sunday: number; late: number }
  rating: number | null
}
export interface NicheZone {
  id: string
  name: string
  department: string
  kind: 'barrio' | 'ciudad'
  barrio: number | null
  population: number
  lat: number
  lng: number
  commerce: number
  premises: { count: number; medianUyu: number | null; sample: number; names: string[] }
}
export interface NicheSpot {
  rubro: string
  zone: string
  lat: number
  lng: number
  people: number
  nearestM: number
  commerce: number
  street: string | null
}
export interface NicheRubro {
  rubro: string
  count: number
  perBusiness: number
  around: number
  sundayShare: number | null
  rating: number | null
  sweptAt: string
}
export interface NichesSnapshot {
  key: string
  generatedAt: string
  rubros: NicheRubro[]
  zones: NicheZone[]
  cells: NicheCell[]
  spots: NicheSpot[]
}

/** `rubro` y `zona` en la dirección. Vacío es «todos». */
export interface NichesQuery {
  rubro: string
  zona: string
}
export function nichesQuery(raw: Record<string, unknown>): NichesQuery {
  const zona = typeof raw.zona === 'string' && /^[a-z0-9-]{2,60}$/.test(raw.zona) ? raw.zona : ''
  return { rubro: negocioRubro(raw.rubro)?.key ?? '', zona }
}
export const nichesQueryParams = ({ rubro, zona }: NichesQuery): Record<string, string> => ({
  ...(rubro && { rubro }),
  ...(zona && { zona }),
})

/** Una zona en la lista y en el mapa. `gaps`: en cuántos rubros tiene un hueco. */
export interface NicheZoneView extends NicheZone {
  gaps: number
}
export interface NichesView {
  /** `preparing`: el job todavía no corrió. `unavailable`: la base no contesta. */
  status: 'ready' | 'preparing' | 'unavailable'
  /** Lo que contesta. Mientras llega la vista siguiente, la dirección ya dice otra cosa. */
  query: NichesQuery
  generatedAt: string | null
  rubros: NicheRubro[]
  zones: NicheZoneView[]
  /** Sin elegir nada, los huecos de todos los rubros. Con un rubro, todas las zonas. Con sólo una zona, los diez rubros. */
  rows: NicheCell[]
  spots: NicheSpot[]
}
export const emptyNiches = (status: 'preparing' | 'unavailable'): NichesView => ({
  status,
  query: { rubro: '', zona: '' },
  generatedAt: null,
  rubros: [],
  zones: [],
  rows: [],
  spots: [],
})

export const NICHE_VERDICTS: Readonly<
  Record<NicheVerdict, { label: string; color: string; icon: string }>
> = Object.freeze({
  hueco: { label: 'Falta', color: '#00796b', icon: 'mdi-arrow-down-bold-circle-outline' },
  posible: { label: 'Podría faltar', color: '#6fb7ac', icon: 'mdi-help-circle-outline' },
  vecinos: { label: 'Lo cubren cerca', color: '#d9c9a3', icon: 'mdi-map-marker-radius-outline' },
  parejo: { label: 'Parejo', color: '#c3c9d1', icon: 'mdi-equal' },
  lleno: { label: 'Ya hay muchos', color: '#c8643c', icon: 'mdi-store-outline' },
})
export const NICHE_BLOCKED = 'La ley no deja'
export const verdictLabel = ({ verdict, blocked }: Pick<NicheCell, 'verdict' | 'blocked'>) =>
  blocked ? NICHE_BLOCKED : NICHE_VERDICTS[verdict].label
export const verdictIcon = ({ verdict, blocked }: Pick<NicheCell, 'verdict' | 'blocked'>) =>
  blocked ? 'mdi-gavel' : NICHE_VERDICTS[verdict].icon
const BLOCKED_COLOR = '#7d8794'
export const verdictColor = ({ verdict, blocked }: Pick<NicheCell, 'verdict' | 'blocked'>) =>
  blocked ? BLOCKED_COLOR : NICHE_VERDICTS[verdict].color
/** Los colores del mapa de un rubro, con su nombre. */
export const verdictLegend = (rows: readonly NicheCell[]): { label: string; color: string }[] => [
  ...Object.values(NICHE_VERDICTS),
  ...(rows.some(row => row.blocked) ? [{ label: NICHE_BLOCKED, color: BLOCKED_COLOR }] : []),
]
const ORDER = Object.keys(NICHE_VERDICTS)

/** Un hueco donde se puede abrir. */
export const isGap = (cell: Pick<NicheCell, 'verdict' | 'blocked'>): boolean =>
  cell.verdict === 'hueco' && !cell.blocked
const byGap = (a: NicheCell, b: NicheCell): number =>
  Number(a.blocked ?? false) - Number(b.blocked ?? false) ||
  ORDER.indexOf(a.verdict) - ORDER.indexOf(b.verdict) ||
  a.score - b.score

export function nichesView(snapshot: NichesSnapshot, { rubro, zona }: NichesQuery): NichesView {
  // Una zona que no está en la lista (un enlace viejo) es como no haber elegido ninguna.
  if (!snapshot.zones.some(zone => zone.id === zona)) zona = ''
  const gaps = new Map<string, number>()
  for (const cell of snapshot.cells)
    if (isGap(cell)) gaps.set(cell.zone, (gaps.get(cell.zone) ?? 0) + 1)
  const wanted = (item: { rubro: string; zone: string }): boolean =>
    rubro ? item.rubro === rubro : !zona || item.zone === zona
  return {
    status: 'ready',
    query: { rubro, zona },
    generatedAt: snapshot.generatedAt,
    rubros: snapshot.rubros,
    zones: snapshot.zones.map(zone => ({ ...zone, gaps: gaps.get(zone.id) ?? 0 })),
    rows: snapshot.cells.filter(cell => wanted(cell) && (rubro || zona || isGap(cell))).sort(byGap),
    spots: rubro || zona ? snapshot.spots.filter(wanted).sort((a, b) => b.people - a.people) : [],
  }
}

/** El rectángulo del mapa que muestra una zona con sus puntos: `[[sur, oeste], [norte, este]]`. */
export function zoneFrame(
  zone: Pick<NicheZone, 'id' | 'lat' | 'lng'>,
  spots: readonly NicheSpot[]
): [[number, number], [number, number]] {
  const places = [zone, ...spots.filter(spot => spot.zone === zone.id)]
  const lats = places.map(({ lat }) => lat)
  const lngs = places.map(({ lng }) => lng)
  const margin = 0.02
  return [
    [Math.min(...lats) - margin, Math.min(...lngs) - margin],
    [Math.max(...lats) + margin, Math.max(...lngs) + margin],
  ]
}

/** El hueco más claro de cada rubro, para abrir la página con la respuesta. */
export function topGaps(rows: readonly NicheCell[]): NicheCell[] {
  return NEGOCIO_RUBROS.flatMap(
    ({ key }) => rows.find(row => row.rubro === key && isGap(row)) ?? []
  )
    .slice()
    .sort((a, b) => a.score - b.score)
}

/** Cuántos tendría, en enteros: «13». Cero es que las zonas parecidas no suelen tener. */
export const expectedCount = (cell: Pick<NicheCell, 'expected'>): number =>
  Math.round(cell.expected)

/** Cuántos abren el domingo de los que publican su horario, sólo si son casi todos. */
export function sundayOf({ count, hours }: Pick<NicheCell, 'count' | 'hours'>): number | null {
  return count >= 3 && hours.known >= count * 0.7 ? hours.sunday : null
}
/** Las zonas con más gente donde ninguno de los que publican su horario abre el domingo. */
export function closedOnSunday(
  rows: readonly NicheCell[],
  zones: ReadonlyMap<string, NicheZoneView>,
  most = 8
): NicheZoneView[] {
  return rows
    .filter(row => sundayOf(row) === 0)
    .flatMap(row => zones.get(row.zone) ?? [])
    .sort((a, b) => b.population - a.population)
    .slice(0, most)
}

/**
 * Los locales en alquiler de una zona, en /alquileres-uruguay. null si no hay. Donde los avisos no coinciden en cómo llaman a
 * la zona, los del departamento entero: `place` dice qué se abre.
 */
export function premisesLink(
  zone: NicheZone
): { to: { path: string; query: Record<string, string> }; place: string } | null {
  const { count, names } = zone.premises
  if (!count) return null
  const where: Record<string, string> =
    names.length > 1
      ? { neighborhoods: names.join(',') }
      : names.length
        ? { neighborhood: names[0]! }
        : {}
  return {
    to: {
      path: '/alquileres-uruguay',
      query: { department: zone.department, ...where, type: 'local' },
    },
    place: names.length ? zone.name : zone.department,
  }
}

export const zoneMapId = (zone: Pick<NicheZone, 'id' | 'barrio'>): string =>
  zone.barrio === null ? zone.id : `uy-mo-barrio-${zone.barrio}`

const GAP_STEPS = ['#c3c9d1', '#a9d3cc', '#6fb7ac', '#26978a', '#005a50'] as const
/** El color de una zona según en cuántos rubros tiene un hueco. */
export const gapsColor = (gaps: number): string => GAP_STEPS[Math.min(gaps, GAP_STEPS.length - 1)]!
export const GAPS_LEGEND: readonly { label: string; color: string }[] = GAP_STEPS.map(
  (color, n) => ({
    color,
    label: n === 0 ? 'Ninguno' : n === GAP_STEPS.length - 1 ? `${n} o más` : String(n),
  })
)

export const rubroOfKey = (key: string): NegocioRubro => negocioRubro(key)!
