// Las páginas de lo que ya no se ofrece, una por directorio: la misma interfaz del directorio (sus
// filtros, su tarjeta, su vista rápida) sobre las copias de lo cerrado. docs/app/AVISOS_VENDIDOS.md.
import type { ClosedRubro } from './closedListings'
import type { ClosedFacets, ClosedPace } from './closedScope'
import { multiFilterList, multiFilterOf } from './multiFilter'
import { CLOSED_ESTADOS } from './closedListings'

export interface ClosedPage {
  key: string
  rubro: ClosedRubro
  path: string
  /** El directorio de lo que sigue publicado. */
  live: string
  liveLabel: string
  icon: string
  /** Dónde cuelga: las migas antes de la página. */
  crumb: string
  title: string
  lead: string
  description: string
}

const page = (
  rubro: ClosedRubro,
  live: string,
  slug: string,
  rest: Omit<ClosedPage, 'key' | 'rubro' | 'path' | 'live'> & { key?: string }
): ClosedPage => ({ key: rubro, rubro, path: `${live}/${slug}`, live, ...rest })

export const CLOSED_PAGES = [
  page('movilidad', '/monopatines-electricos-uruguay', 'vendidos', {
    key: 'monopatines',
    icon: 'mdi-scooter-electric',
    liveLabel: 'Monopatines en venta',
    crumb: 'Monopatines eléctricos',
    title: 'Monopatines eléctricos vendidos en Uruguay',
    lead: 'Los monopatines que dejaron de ofrecerse en los últimos 60 días: cuánto pedían, su ficha técnica y cuántos días estuvieron publicados.',
    description:
      'Monopatines eléctricos vendidos o retirados en Uruguay en los últimos 60 días: cuánto pedían, su ficha técnica y cuántos días estuvieron publicados.',
  }),
  page('movilidad', '/bicicletas-electricas-uruguay', 'vendidas', {
    key: 'bicicletas',
    icon: 'mdi-bicycle-electric',
    liveLabel: 'Bicicletas en venta',
    crumb: 'Bicicletas eléctricas',
    title: 'Bicicletas eléctricas vendidas en Uruguay',
    lead: 'Las bicicletas eléctricas que dejaron de ofrecerse en los últimos 60 días: cuánto pedían, su ficha técnica y cuántos días estuvieron publicadas.',
    description:
      'Bicicletas eléctricas vendidas o retiradas en Uruguay en los últimos 60 días: cuánto pedían, su ficha técnica y cuántos días estuvieron publicadas.',
  }),
  page('equipar', '/equipar-casa-uruguay/productos', 'vendidos', {
    icon: 'mdi-sofa-outline',
    liveLabel: 'Productos en venta',
    crumb: 'Equipar una casa',
    title: 'Productos para la casa vendidos en Uruguay',
    lead: 'Heladeras, lavarropas, colchones y muebles que dejaron de ofrecerse en los últimos 60 días: cuánto pedían y cuántos días estuvieron publicados.',
    description:
      'Heladeras, lavarropas, colchones y muebles vendidos en Uruguay en los últimos 60 días: cuánto pedían y cuántos días estuvieron publicados.',
  }),
  page('cortadoras', '/cortadoras-de-cesped-uruguay', 'vendidas', {
    icon: 'mdi-mower',
    liveLabel: 'Cortadoras en venta',
    crumb: 'Cortadoras de césped',
    title: 'Cortadoras de césped vendidas en Uruguay',
    lead: 'Las cortadoras, tractores y robots que dejaron de ofrecerse en los últimos 60 días: cuánto pedían y cuántos días estuvieron publicados.',
    description:
      'Cortadoras de césped, tractores y robots vendidos en Uruguay en los últimos 60 días: cuánto pedían y cuántos días estuvieron publicados.',
  }),
  page('computadoras', '/computadoras-usadas-uruguay', 'vendidas', {
    icon: 'mdi-laptop',
    liveLabel: 'Computadoras en venta',
    crumb: 'Computadoras usadas',
    title: 'Computadoras usadas vendidas en Uruguay',
    lead: 'Las notebooks, las PC y las piezas que dejaron de ofrecerse en los últimos 60 días: cuánto pedían, qué traían y cuántos días estuvieron publicadas.',
    description:
      'Notebooks y PC usadas vendidas en Uruguay en los últimos 60 días: cuánto pedían, qué traían y cuántos días estuvieron publicadas.',
  }),
  page('autos', '/autos-usados-uruguay', 'vendidos', {
    icon: 'mdi-car',
    liveLabel: 'Autos en venta',
    crumb: 'Autos usados',
    title: 'Autos usados vendidos en Uruguay',
    lead: 'Los autos que dejaron de ofrecerse en los últimos 60 días: cuánto pedían, sus kilómetros, su versión y cuántos días estuvieron publicados.',
    description:
      'Autos usados vendidos o retirados en Uruguay en los últimos 60 días: cuánto pedían, sus kilómetros y cuántos días estuvieron publicados.',
  }),
  page('motos', '/motos-usadas-uruguay', 'vendidas', {
    icon: 'mdi-motorbike',
    liveLabel: 'Motos en venta',
    crumb: 'Motos usadas',
    title: 'Motos usadas vendidas en Uruguay',
    lead: 'Las motos que dejaron de ofrecerse en los últimos 60 días: cuánto pedían, su cilindrada y cuántos días estuvieron publicadas.',
    description:
      'Motos usadas vendidas o retiradas en Uruguay en los últimos 60 días: cuánto pedían, su cilindrada y cuántos días estuvieron publicadas.',
  }),
  page('alquileres', '/alquileres-uruguay', 'alquilados', {
    icon: 'mdi-home-city-outline',
    liveLabel: 'Alquileres disponibles',
    crumb: 'Alquileres',
    title: 'Alquileres que ya se alquilaron en Uruguay',
    lead: 'Las casas y los apartamentos que dejaron de ofrecerse en los últimos 60 días: cuánto pedían, dónde quedan y cuántos días estuvieron publicados.',
    description:
      'Casas y apartamentos alquilados o retirados en Uruguay en los últimos 60 días: cuánto pedían y cuántos días estuvieron publicados.',
  }),
  page('viviendas', '/venta-viviendas-uruguay', 'vendidas', {
    icon: 'mdi-home-outline',
    liveLabel: 'Viviendas en venta',
    crumb: 'Viviendas en venta',
    title: 'Casas y apartamentos vendidos en Uruguay',
    lead: 'Las viviendas que dejaron de ofrecerse en los últimos 60 días: cuánto pedían, dónde quedan y cuántos días estuvieron publicadas.',
    description:
      'Casas y apartamentos vendidos o retirados en Uruguay en los últimos 60 días: cuánto pedían y cuántos días estuvieron publicados.',
  }),
  page('repuestos', '/repuestos-de-autos-uruguay', 'vendidos', {
    icon: 'mdi-car-cog',
    liveLabel: 'Repuestos en venta',
    crumb: 'Repuestos de autos',
    title: 'Autos por partes vendidos en Uruguay',
    lead: 'Los autos que se ofrecían para repuestos y dejaron de publicarse en los últimos 60 días: de qué marca y modelo eran, dónde estaban y cuántos días estuvieron publicados.',
    description:
      'Autos por partes vendidos o retirados en Uruguay en los últimos 60 días: marca, modelo, dónde estaban y cuántos días estuvieron publicados.',
  }),
] as const satisfies readonly ClosedPage[]

export type ClosedPageKey = (typeof CLOSED_PAGES)[number]['key']

/** La página de lo vendido de un directorio; undefined si ahí nada se vende (tiendas, modelos). */
export const closedPageOf = (key: string): ClosedPage | undefined =>
  CLOSED_PAGES.find(item => item.key === key)

export function closedPage(key: string): ClosedPage {
  const found = CLOSED_PAGES.find(item => item.key === key)
  if (!found) throw new Error(`closedPages: no hay página «${key}»`)
  return found
}

// ── El índice, /avisos-vendidos-uruguay ─────────────────────────────────────
export interface ClosedHubItem {
  key: ClosedPageKey
  /** Los que muestra su página sin filtros. */
  total: number
  /** Los que quien publicó marcó como vendidos o alquilados. */
  sold: number
  pace: ClosedPace | null
}
export interface ClosedHubResponse {
  status: 'ok' | 'unavailable'
  items: ClosedHubItem[]
}

/** Lo que la respuesta de cualquier directorio dice de sí. */
export interface ClosedResponse {
  total: number
  status?: string
  closed?: ClosedFacets
}

export const closedAnswered = (
  response: ClosedResponse | null | undefined
): response is ClosedResponse => !!response && response.status !== 'unavailable'

/**
 * Qué se dibuja en el lugar del directorio. Sin una primera respuesta, o sin ninguna copia todavía, el
 * directorio vacío no diría nada. Con `keep` (ya contestó alguna vez, o muestra «Guardadas» sin ninguna)
 * se queda aunque no haya respuesta: sacarlo se llevaría los filtros con los que se sale de ahí. PURA.
 */
export function closedPageState(
  response: ClosedResponse | null | undefined,
  { keep, filtered }: { keep: boolean; filtered: boolean }
): 'ok' | 'preparing' | 'unavailable' {
  if (!closedAnswered(response)) return keep ? 'ok' : 'unavailable'
  return response.total || response.closed?.cells.length || filtered ? 'ok' : 'preparing'
}

/**
 * Hasta el 26/12/2026 el índice era una sola lista de todos los rubros: `?rubro=autos&estado=vendido`
 * es hoy la página de autos con ese filtro. null si la dirección no elige un solo rubro. PURA.
 */
export function closedLegacyTarget(
  query: Record<string, unknown>
): { path: string; query: Record<string, string> } | null {
  const rubros = multiFilterList(
    multiFilterOf(
      query.rubro,
      CLOSED_PAGES.map(item => item.rubro)
    )
  )
  const target = rubros.length === 1 && CLOSED_PAGES.find(item => item.rubro === rubros[0])
  if (!target) return null
  const cierre = multiFilterOf(query.estado, CLOSED_ESTADOS)
  return { path: target.path, query: cierre ? { cierre } : {} }
}
