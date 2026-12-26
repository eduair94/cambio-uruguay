// La versión «ya no se ofrece» de cada directorio. La consulta, las facetas y la fila son las del
// directorio de siempre (se corre el MISMO código de su API) sobre la colección de copias, con lo que
// tienen de propio estas páginas: qué pasó, cuándo y cuántos días estuvo publicado.
import type { H3Event } from 'h3'
import type { Model } from 'mongoose'
import { closedCopyKey, closedCopyModel } from '../models/ClosedCopies'
import { connectDb } from './db'
import { softFacet } from './softFacet'
import { CLOSED_WINDOW_DAYS, closedStatesOf, type ClosedRubro } from '../../utils/closedListings'
import { multiFilterList } from '../../utils/multiFilter'
import {
  CLOSED_AGOS,
  CLOSED_TOOK,
  CLOSED_TOOKS,
  closedInfo,
  closedScopeOf,
  type ClosedCell,
  type ClosedFacets,
  type ClosedInfo,
  type ClosedPace,
  type ClosedScope,
  type ClosedTook,
} from '../../utils/closedScope'

type Match = Record<string, unknown>
type Raw = Record<string, unknown>
type Collation = Readonly<{ locale: string; strength: 1 | 2 | 3 }>
const DAY = 86_400_000
const MAX_MS = 10_000
/** Menos ventas que éstas no dicen cuánto se tarda. */
const PACE_MIN = 10

/** Lo que en un directorio quiere decir «sigue a la venta hoy», y en una copia no puede cumplirse. */
const ON_SALE_FIELDS = ['lastSeen', 'unavailable', 'freshUntil']

/** La consulta del directorio sin exigir que el aviso siga publicado. PURA. */
export function withoutOnSale(match: Match): Match {
  const out: Match = {}
  for (const [field, value] of Object.entries(match)) {
    if (ON_SALE_FIELDS.includes(field)) continue
    out[field] =
      field === '$and' && Array.isArray(value)
        ? value.map(item => withoutOnSale(item as Match))
        : value
  }
  // `$and: [{}]` es válido y `$and: []` no: una cláusula que quedó vacía se deja vacía.
  return out
}

const cut = (now: number, days: number): string => new Date(now - days * DAY).toISOString()

/** Las cláusulas de lo que se eligió en «Qué pasó», «Cuándo» y «Cuánto tardó». PURA. */
export function closedClauses(scope: ClosedScope, now: number): Match[] {
  const took = multiFilterList(scope.demora).map(item => CLOSED_TOOK[item as ClosedTook])
  return [
    { 'closed.since': { $gte: cut(now, Number(scope.cerrado) || CLOSED_WINDOW_DAYS) } },
    ...(scope.cierre ? [{ 'closed.state': { $in: [...closedStatesOf(scope.cierre)] } }] : []),
    ...(took.length
      ? [
          {
            $or: took.map(({ min, max }) => ({
              'closed.days': { $gte: min, ...(Number.isFinite(max) ? { $lte: max } : {}) },
            })),
          },
        ]
      : []),
  ]
}

/** El orden de la página; null cuando se eligió uno del directorio. PURA. */
export function closedSort(scope: ClosedScope, key: string): Record<string, 1 | -1> | null {
  // Una fila sin días sabidos encabezaría «los más rápidos»: `closedDirectory` la deja afuera.
  if (scope.ordenCierre === 'rapido') return { 'closed.days': 1, 'closed.since': -1, [key]: 1 }
  if (scope.ordenCierre === 'lento') return { 'closed.days': -1, 'closed.since': -1, [key]: 1 }
  if (scope.ordenCierre === 'directorio') return null
  return { 'closed.certain': -1, 'closed.since': -1, [key]: 1 }
}

/**
 * El pedido sin el orden del directorio, salvo que se haya elegido uno: varios de sus órdenes sacan
 * las filas que no declaran el dato («por potencia»). PURA.
 */
export function rawForDirectory(raw: Raw, scope: ClosedScope): Raw {
  if (scope.ordenCierre === 'directorio') return raw
  const { orden: _orden, sort: _sort, ...rest } = raw
  return rest
}

/** La colección de copias, vista como la del directorio: toda lectura lleva las cláusulas de acá. */
export function scopedModel(model: Model<any>, clauses: readonly Match[]): Model<any> {
  const scoped = (match: Match = {}): Match => ({ $and: [withoutOnSale(match), ...clauses] })
  return {
    find: (match?: Match) => model.find(scoped(match)),
    countDocuments: (match?: Match) => model.countDocuments(scoped(match)),
    aggregate: (stages: Record<string, unknown>[]) => {
      const [head, ...rest] = stages
      return model.aggregate(
        (head && '$match' in head
          ? [{ $match: scoped(head.$match as Match) }, ...rest]
          : [{ $match: scoped() }, ...stages]) as any[]
      )
    },
  } as unknown as Model<any>
}

/** Cada aviso en su casillero, para contar las opciones de los tres filtros de una sola pasada. */
async function closedCells(
  model: Model<any>,
  match: Match,
  now: number,
  collation?: Collation
): Promise<ClosedCell[]> {
  const rows = await model
    .aggregate<{ _id: Omit<ClosedCell, 'count'>; count: number }>([
      { $match: { $and: [match, ...closedClauses(closedScopeOf({}), now)] } },
      {
        $group: {
          _id: {
            state: '$closed.state',
            ago: {
              $switch: {
                branches: CLOSED_AGOS.map(ago => ({
                  case: { $gte: ['$closed.since', cut(now, Number(ago))] },
                  then: ago,
                })),
                default: '',
              },
            },
            took: {
              $switch: {
                branches: CLOSED_TOOKS.map(took => ({
                  case: {
                    $and: [
                      { $gte: ['$closed.days', CLOSED_TOOK[took].min] },
                      ...(Number.isFinite(CLOSED_TOOK[took].max)
                        ? [{ $lte: ['$closed.days', CLOSED_TOOK[took].max] }]
                        : []),
                    ],
                  },
                  then: took,
                })),
                default: '',
              },
            },
          },
          count: { $sum: 1 },
        },
      },
    ])
    .option({ maxTimeMS: MAX_MS, ...(collation && { collation }) })
  return rows.map(({ _id, count }) => ({ ..._id, count }))
}

/** La mitad de lo vendido que cumple los filtros, con fecha del portal, tardó esto o menos. */
export async function closedPace(
  model: Model<any>,
  match: Match,
  now: number,
  collation?: Collation
): Promise<ClosedPace | null> {
  const rows = (await model
    .find({
      $and: [
        match,
        ...closedClauses(closedScopeOf({}), now),
        {
          'closed.state': 'sold',
          'closed.listedExact': true,
          'closed.days': { $type: 'number' },
        },
      ],
    })
    .select({ _id: 0, 'closed.days': 1 })
    .setOptions({ maxTimeMS: MAX_MS, ...(collation && { collation }) })
    .lean()) as Array<{ closed: { days: number } }>
  return paceOf(rows.map(row => row.closed.days))
}

/** PURA. */
export function paceOf(days: readonly number[]): ClosedPace | null {
  if (days.length < PACE_MIN) return null
  const sorted = [...days].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  const median =
    sorted.length % 2 ? sorted[middle]! : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2)
  return { median, of: sorted.length }
}

async function closedBlocks(
  model: Model<any>,
  key: string,
  ids: readonly string[]
): Promise<Map<string, ClosedInfo>> {
  const rows = (await model
    .find({ [key]: { $in: ids } })
    .select({ _id: 0, [key]: 1, closed: 1 })
    .maxTimeMS(MAX_MS)
    .lean()) as Raw[]
  const blocks = new Map<string, ClosedInfo>()
  for (const row of rows) {
    const block = closedInfo(row.closed)
    if (block) blocks.set(String(row[key]), block)
  }
  return blocks
}

/** De qué colección contesta la API de un directorio; sin nada, la de lo publicado y su orden. */
export interface DirectorySource {
  model?: Model<any>
  /** Reemplaza el orden pedido; null deja el del directorio. */
  sort?: Record<string, 1 | -1> | null
}

/**
 * La respuesta del directorio `rubro` sobre lo que ya no se ofrece.
 *
 *     closedDirectory(event, 'movilidad', {
 *       match: raw => equiparProductosMatch(equiparProductosNormalize(raw, 'movilidad'), ''),
 *       respond: (raw, source) => retailProductosResponse(event, raw, { ...source, … }),
 *     })
 *
 * `match` es la consulta del directorio con los filtros del pedido: con ella se cuentan los filtros
 * propios de estas páginas. `respond` corre el cuerpo de su API sobre `source`. A cada fila devuelta
 * se le pega su bloque `closed`, así ninguna proyección pública tuvo que aprender el campo.
 */
export async function closedDirectory<T extends { items: object[] }>(
  event: H3Event,
  rubro: ClosedRubro,
  directory: {
    match: (raw: Raw) => Match | Promise<Match>
    respond: (raw: Raw, source: Required<DirectorySource>) => Promise<T>
    /** La de las consultas del directorio, si compara sin acentos: los conteos son de lo mismo. */
    collation?: Collation
    /** Lo que se vacía en un aviso que se retiró (utils/closedRemoved.ts): su foto, su texto y su enlace. */
    removed: Partial<T['items'][number]> | ((item: T['items'][number]) => T['items'][number])
  },
  now: number = Date.now()
): Promise<T & { closed: ClosedFacets }> {
  const query = getQuery(event) as Raw
  const scope = closedScopeOf(query)
  const raw = rawForDirectory(query, scope)
  const key = closedCopyKey(rubro)
  const model = closedCopyModel(rubro)
  const clauses = closedClauses(scope, now)
  if (scope.ordenCierre === 'rapido' || scope.ordenCierre === 'lento')
    clauses.push({ 'closed.days': { $type: 'number' } })
  await connectDb()
  const match = withoutOnSale(await directory.match(raw))
  const [response, cells, pace] = await Promise.all([
    directory.respond(raw, {
      model: scopedModel(model, clauses),
      sort: closedSort(scope, key),
    }),
    softFacet(closedCells(model, match, now, directory.collation), []),
    softFacet(closedPace(model, match, now, directory.collation), null),
  ])
  // Con un conteo caído la respuesta sale igual, pero no se guarda en ninguna caché.
  if (cells.degraded || pace.degraded) setResponseHeader(event, 'cache-control', 'no-store')
  const ids = response.items.map(item => String((item as Raw)[key]))
  const blocks = ids.length ? await closedBlocks(model, key, ids) : new Map<string, ClosedInfo>()
  return {
    ...response,
    items: response.items.map(item => {
      const closed = blocks.get(String((item as Raw)[key]))
      if (!closed) return item
      const { removed } = directory
      if (closed.state !== 'removed') return { ...item, closed }
      return {
        ...(typeof removed === 'function' ? removed(item) : { ...item, ...removed }),
        closed,
      }
    }),
    closed: { cells: cells.value, pace: pace.value },
  }
}
