// Lo que tienen de propio las páginas de avisos cerrados de cada directorio («Autos vendidos»,
// «Alquilados»…): qué pasó con el aviso, cuándo y cuántos días estuvo publicado. Los demás filtros,
// la tarjeta y los datos son los del directorio de siempre. El bloque `closed` lo escribe
// `sync_closed_listings.ts` en la copia de cada fila (docs/app/AVISOS_VENDIDOS.md).
import {
  CLOSED_ESTADO,
  CLOSED_ESTADOS,
  CLOSED_STATES,
  closedNumber,
  closedStatesOf,
  type ClosedEstado,
  type ClosedRubro,
  type ClosedState,
} from './closedListings'
import { multiFilterLabel, multiFilterList, multiFilterOf } from './multiFilter'

/** El bloque `closed` de una fila, como sale al navegador. */
export interface ClosedInfo {
  state: ClosedState
  /** El día que lo vimos cerrado; en `unlisted`, el último que estuvo publicado. */
  since: string
  /** Días publicado. Sólo con `state: 'sold'` se lee como lo que tardó en venderse. */
  days: number | null
  /** false: el portal no dice cuándo se publicó y los días cuentan desde que lo vimos. */
  exact: boolean
}

/** Una fila de cualquier directorio que puede venir cerrada. */
export type MaybeClosed = { closed?: ClosedInfo }

// ── La consulta ─────────────────────────────────────────────────────────────
// Nombres que ningún directorio usa: `estado`, `dias` y `orden` ya son de ellos.
export const CLOSED_SCOPE_KEYS = ['cierre', 'cerrado', 'demora', 'ordenCierre'] as const
export type ClosedScopeKey = (typeof CLOSED_SCOPE_KEYS)[number]

/** Cuántos días hace que se cerró, a lo sumo. */
export const CLOSED_AGOS = ['7', '15', '30'] as const
export type ClosedAgo = '' | (typeof CLOSED_AGOS)[number]

/** Cuántos días estuvo publicado. */
export const CLOSED_TOOKS = ['semana', 'mes', 'trimestre', 'mas'] as const
export type ClosedTook = (typeof CLOSED_TOOKS)[number]
export const CLOSED_TOOK: Readonly<
  Record<ClosedTook, { label: string; min: number; max: number }>
> = {
  semana: { label: 'Hasta 7 días', min: 0, max: 7 },
  mes: { label: 'De 8 a 30 días', min: 8, max: 30 },
  trimestre: { label: 'De 31 a 90 días', min: 31, max: 90 },
  mas: { label: 'Más de 90 días', min: 91, max: Infinity },
}

/** `directorio`: el orden del propio directorio (precio, año…), que viaja en su parámetro. */
export const CLOSED_SCOPE_SORTS = ['', 'rapido', 'lento', 'directorio'] as const
export type ClosedScopeSort = (typeof CLOSED_SCOPE_SORTS)[number]

export interface ClosedScope {
  /** Varios, separados por coma (utils/multiFilter.ts). */
  cierre: string
  cerrado: ClosedAgo
  demora: string
  ordenCierre: ClosedScopeSort
}

const first = (value: unknown): string =>
  String((Array.isArray(value) ? value[0] : value) ?? '').trim()

export function closedScopeOf(raw: Record<string, unknown>): ClosedScope {
  const cerrado = first(raw.cerrado) as ClosedAgo
  const orden = first(raw.ordenCierre) as ClosedScopeSort
  return {
    cierre: multiFilterOf(raw.cierre, CLOSED_ESTADOS),
    cerrado: (CLOSED_AGOS as readonly string[]).includes(cerrado) ? cerrado : '',
    demora: multiFilterOf(raw.demora, CLOSED_TOOKS),
    ordenCierre: CLOSED_SCOPE_SORTS.includes(orden) ? orden : '',
  }
}

/** Sólo lo puesto: la misma búsqueda es siempre la misma dirección. */
export function closedScopeParams(scope: ClosedScope): Record<string, string> {
  const params: Record<string, string> = {}
  for (const key of CLOSED_SCOPE_KEYS) if (scope[key]) params[key] = scope[key]
  return params
}

// ── Lo que se elige ─────────────────────────────────────────────────────────
/** «Vendido o alquilado» es de la página que junta todo; en un directorio es una de las dos. */
export const closedEstadoLabel = (estado: ClosedEstado, rubro: ClosedRubro): string =>
  estado === 'vendido'
    ? rubro === 'alquileres'
      ? 'Alquilado'
      : 'Vendido'
    : CLOSED_ESTADO[estado].label

/** Un aviso por casillero: estado × hace cuánto × cuántos días duró. De acá salen todos los conteos. */
export interface ClosedCell {
  state: ClosedState
  /** El menor de `CLOSED_AGOS` que lo incluye; '' si se cerró antes. */
  ago: ClosedAgo
  took: ClosedTook | ''
  count: number
}
/** Cuánto tardó en venderse lo que cumple los filtros del directorio, con fecha del portal. */
export interface ClosedPace {
  median: number
  of: number
}
export interface ClosedFacets {
  cells: ClosedCell[]
  pace: ClosedPace | null
}

const within = (cell: ClosedCell, scope: ClosedScope, skip: ClosedScopeKey): boolean =>
  (skip === 'cierre' || closedStatesOf(scope.cierre).includes(cell.state)) &&
  (skip === 'cerrado' ||
    !scope.cerrado ||
    (cell.ago !== '' && Number(cell.ago) <= Number(scope.cerrado))) &&
  (skip === 'demora' || !scope.demora || multiFilterList(scope.demora).includes(cell.took))

export interface ClosedChoice {
  title: string
  value: string
  label: string
}
const choice = (value: string, label: string, cells: readonly ClosedCell[]): ClosedChoice => ({
  title: `${label} (${closedNumber(cells.reduce((sum, cell) => sum + cell.count, 0))})`,
  value,
  label,
})

/** Las opciones de un filtro, contadas con los otros dos puestos y sin el propio. */
export function closedChoices(
  key: Exclude<ClosedScopeKey, 'ordenCierre'>,
  facets: ClosedFacets | null,
  scope: ClosedScope,
  rubro: ClosedRubro
): ClosedChoice[] {
  const cells = (facets?.cells ?? []).filter(cell => within(cell, scope, key))
  if (key === 'cierre')
    return CLOSED_ESTADOS.map(estado =>
      choice(
        estado,
        closedEstadoLabel(estado, rubro),
        cells.filter(cell => CLOSED_ESTADO[estado].states.includes(cell.state))
      )
    )
  if (key === 'demora')
    return CLOSED_TOOKS.map(took =>
      choice(
        took,
        CLOSED_TOOK[took].label,
        cells.filter(cell => cell.took === took)
      )
    )
  return CLOSED_AGOS.map(ago =>
    choice(
      ago,
      closedAgoLabel(ago),
      cells.filter(cell => cell.ago !== '' && Number(cell.ago) <= Number(ago))
    )
  )
}

export const closedAgoLabel = (ago: string): string => `Últimos ${ago} días`

export interface ClosedScopeChip {
  key: string
  label: string
}
export function closedScopeChips(scope: ClosedScope, rubro: ClosedRubro): ClosedScopeChip[] {
  const chips: ClosedScopeChip[] = []
  if (scope.cierre)
    chips.push({
      key: 'cierre',
      label: multiFilterLabel(scope.cierre, item => closedEstadoLabel(item as ClosedEstado, rubro)),
    })
  if (scope.cerrado) chips.push({ key: 'cerrado', label: closedAgoLabel(scope.cerrado) })
  if (scope.demora)
    chips.push({
      key: 'demora',
      label: multiFilterLabel(scope.demora, item => CLOSED_TOOK[item as ClosedTook].label),
    })
  return chips
}

// ── Lo que se lee ───────────────────────────────────────────────────────────
/** El bloque tal como lo guarda el job, campo por campo; null si la fila no está cerrada. */
export function closedInfo(block: unknown): ClosedInfo | null {
  const row = block as Record<string, unknown> | null | undefined
  const state = CLOSED_STATES.find(item => item === row?.state)
  if (!row || !state || typeof row.since !== 'string') return null
  return {
    state,
    since: row.since,
    days: typeof row.days === 'number' && row.days >= 0 ? Math.floor(row.days) : null,
    exact: row.listedExact === true,
  }
}

/**
 * Cuánto duró el aviso. Sólo lo que quien publicó marcó como vendido se lee como «se vendió en»; sin
 * la fecha del portal contamos desde que lo vimos, así que es un piso y lo dice.
 */
export function closedTookLabel(closed: ClosedInfo, rubro: ClosedRubro): string {
  const time = closedNumberOfDays(closed)
  if (!time) return ''
  const verb =
    closed.state !== 'sold'
      ? 'Estuvo publicado'
      : rubro === 'alquileres'
        ? 'Se alquiló en'
        : 'Se vendió en'
  return `${verb} ${time}`
}
/** «12 días», «12 días o más» si no sabemos cuándo se publicó, o nada si no se sabe. */
export function closedNumberOfDays({ days, exact }: ClosedInfo): string {
  if (days === null) return ''
  if (days === 0) return exact ? 'menos de un día' : ''
  return `${closedNumber(days)} ${days === 1 ? 'día' : 'días'}${exact ? '' : ' o más'}`
}

/** El enlace al original sirve mientras el portal lo conteste: retirado, no lleva a ningún lado. */
export const closedLinkWorks = (closed: ClosedInfo): boolean =>
  closed.state !== 'removed' && closed.state !== 'unlisted'

/** «La mitad se vendió en 12 días o menos.» */
export function closedPaceLine({ median }: ClosedPace, rubro: ClosedRubro): string {
  const verb = rubro === 'alquileres' ? 'se alquiló' : 'se vendió'
  const days = closedNumber(median)
  return median <= 1
    ? `La mitad ${verb} en un día o menos.`
    : `La mitad ${verb} en ${days} días o menos.`
}
