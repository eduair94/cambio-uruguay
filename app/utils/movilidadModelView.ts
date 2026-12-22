// La tabla de modelos de los dos hubs de movilidad (/monopatines-electricos-uruguay y
// /bicicletas-electricas-uruguay) y su vista rápida: components/movilidad/MovilidadModelTable.vue y
// MovilidadModelQuickView.vue. Acá está lo que cambia de una categoría a la otra y las dos cuentas que
// la vista rápida necesita sin la página (el orden en que pasa con las flechas y sus fotos).
//
// `app/utils` es un espacio de auto-import plano: todo lleva el prefijo `movilidadModel`/`MOVILIDAD_MODEL_`.
import { BICICLETA_VARIANT_LABEL, bicicletaSpecTableRows } from './bicicletaModelos'
import {
  MONOPATIN_VARIANT_LABEL,
  monopatinSpecTableRows,
  type MonopatinConsensus,
  type MonopatinModelOffer,
  type MonopatinModelSummary,
  type MonopatinSpecTableRow,
  type MovilidadBrandSheet,
} from './monopatinModelos'
import { MOVILIDAD_MODEL_HUBS, type MovilidadModelCategoria } from './movilidadModelos'

export interface MovilidadModelView {
  hub: string
  comparePath: string
  /** El ícono de la miniatura sin foto. */
  icon: string
  /** «usado» o «usada», al lado de un precio «desde» que sólo tiene ofertas usadas. */
  usedWord: string
  /** El rótulo de la bandeja del comparador. */
  compareLabel: string
  variantLabels: Readonly<Record<string, string>>
  specRows: (
    specs: MonopatinConsensus,
    sheet?: MovilidadBrandSheet | null
  ) => MonopatinSpecTableRow[]
}

export const MOVILIDAD_MODEL_VIEW: Readonly<Record<MovilidadModelCategoria, MovilidadModelView>> = {
  'monopatin-electrico': {
    hub: MOVILIDAD_MODEL_HUBS['monopatin-electrico'],
    comparePath: `${MOVILIDAD_MODEL_HUBS['monopatin-electrico']}/comparar`,
    icon: 'mdi-scooter-electric',
    usedWord: 'usado',
    compareLabel: 'Comparar monopatines',
    variantLabels: MONOPATIN_VARIANT_LABEL,
    specRows: monopatinSpecTableRows,
  },
  'bicicleta-electrica': {
    hub: MOVILIDAD_MODEL_HUBS['bicicleta-electrica'],
    comparePath: `${MOVILIDAD_MODEL_HUBS['bicicleta-electrica']}/comparar`,
    icon: 'mdi-bicycle-electric',
    usedWord: 'usada',
    compareLabel: 'Comparar bicicletas',
    variantLabels: BICICLETA_VARIANT_LABEL,
    specRows: bicicletaSpecTableRows,
  },
}

/** Una fila de la tabla: el resumen del modelo, su lugar en el catálogo y el precio por el que ordena. */
export type MovilidadModelRow = MonopatinModelSummary & { rank: number; fromPrice: number | null }

export const movilidadModelRows = (models: readonly MonopatinModelSummary[]): MovilidadModelRow[] =>
  models.map((model, rank) => ({
    ...model,
    rank,
    fromPrice: model.newMin ?? model.usedMin ?? null,
  }))

export interface MovilidadModelSort {
  key: string
  order?: 'asc' | 'desc' | boolean
}

/**
 * Las filas en el orden en que se ven. La tabla dibuja las flechas del encabezado, pero el orden lo
 * pone esta función, porque la vista rápida tiene que pasar de modelo en el MISMO orden y VDataTable
 * no avisa en cuál dejó las filas. Un modelo sin precio va al final en los dos sentidos: «el más
 * barato primero» no puede empezar por uno que no tiene precio.
 */
export function movilidadModelOrder(
  rows: readonly MovilidadModelRow[],
  sortBy: readonly MovilidadModelSort[]
): MovilidadModelRow[] {
  const sort = sortBy[0]
  if (!sort) return [...rows]
  const sign = sort.order === 'desc' ? -1 : 1
  return [...rows].sort((a, b) => {
    if (sort.key === 'name') return sign * a.name.localeCompare(b.name, 'es') || a.rank - b.rank
    const key = sort.key === 'sellers' ? 'sellers' : 'fromPrice'
    const left = a[key]
    const right = b[key]
    if (left === null && right === null) return a.rank - b.rank
    if (left === null) return 1
    if (right === null) return -1
    return sign * (left - right) || a.rank - b.rank
  })
}

/** Cuántas fotos muestra la vista rápida: las primeras ofertas de vendedores distintos alcanzan. */
export const MOVILIDAD_MODEL_QUICK_PHOTOS = 8

/**
 * Las fotos del modelo para la vista rápida: la de la tabla primero (la que se tocó), después la de
 * cada oferta, la más barata primero y sin repetir una foto que dos vendedores comparten.
 */
export function movilidadModelPictures(
  image: string | null,
  offers: readonly Pick<MonopatinModelOffer, 'image' | 'priceUyu'>[] = []
): string[] {
  const seen = new Set<string>()
  const pictures: string[] = []
  const add = (url: string | null | undefined) => {
    if (!url || seen.has(url) || pictures.length >= MOVILIDAD_MODEL_QUICK_PHOTOS) return
    seen.add(url)
    pictures.push(url)
  }
  add(image)
  for (const offer of [...offers].sort((a, b) => a.priceUyu - b.priceUyu)) add(offer.image)
  return pictures
}
