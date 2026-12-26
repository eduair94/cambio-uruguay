// Los avisos que dejaron de ofrecerse: rubros, estados y cómo se leen. Lo escribe
// `sync_closed_listings.ts` (docs/app/AVISOS_VENDIDOS.md); rubros y estados son espejo de
// `classes/closedlistings/types.ts` (tests/closedlistings/build.test.ts compara las dos listas). Las
// páginas están en `closedPages.ts` y sus filtros propios en `closedScope.ts`.
import { dateLocale, siteTimeZone } from './format'
import { multiFilterList } from './multiFilter'

export const CLOSED_PATH = '/avisos-vendidos-uruguay'
export const CLOSED_WINDOW_DAYS = 60

export const CLOSED_RUBROS = [
  'computadoras',
  'alquileres',
  'viviendas',
  'autos',
  'motos',
  'equipar',
  'movilidad',
  'cortadoras',
  'repuestos',
] as const
export type ClosedRubro = (typeof CLOSED_RUBROS)[number]

export const CLOSED_STATES = ['sold', 'reserved', 'paused', 'removed', 'unlisted'] as const
export type ClosedState = (typeof CLOSED_STATES)[number]

/**
 * Lo que se elige en la página. «Ya no está publicado» junta dos estados guardados: el aviso que
 * Facebook dio por retirado y el que su portal dejó de publicar. Para quien mira son lo mismo: se fue
 * y nadie dijo por qué.
 */
export const CLOSED_ESTADOS = ['vendido', 'reservado', 'pausado', 'retirado'] as const
export type ClosedEstado = (typeof CLOSED_ESTADOS)[number]
export const CLOSED_ESTADO: Readonly<
  Record<ClosedEstado, { label: string; states: readonly ClosedState[] }>
> = {
  vendido: { label: 'Vendido o alquilado', states: ['sold'] },
  reservado: { label: 'Reservado', states: ['reserved'] },
  pausado: { label: 'Pausado', states: ['paused'] },
  retirado: { label: 'Ya no está publicado', states: ['removed', 'unlisted'] },
}

/** Los estados guardados que pide la búsqueda; todos si no pide ninguno. */
export const closedStatesOf = (estado: string): readonly ClosedState[] =>
  estado
    ? multiFilterList(estado).flatMap(item => CLOSED_ESTADO[item as ClosedEstado].states)
    : CLOSED_STATES

export const closedNumber = (value: number): string => value.toLocaleString('es-UY')

/** Lo que dice la etiqueta de la tarjeta. */
export function closedStateLabel(listing: { state: ClosedState; rubro: ClosedRubro }): string {
  if (listing.state === 'sold') return listing.rubro === 'alquileres' ? 'Alquilado' : 'Vendido'
  if (listing.state === 'reserved') return 'Reservado'
  if (listing.state === 'paused') return 'Pausado'
  return 'Ya no está publicado'
}

/** «24 de diciembre», en el idioma del lector y en hora de Uruguay. */
export function closedDay(value: string, locale = 'es'): string {
  const at = Date.parse(value)
  if (!Number.isFinite(at)) return ''
  return new Intl.DateTimeFormat(dateLocale(locale), {
    day: 'numeric',
    month: 'long',
    timeZone: siteTimeZone(value),
  }).format(at)
}
/**
 * Lo que va delante de la fecha: el día que lo vimos así, o el último que estuvo publicado. Aparte de
 * ella, porque la frase entera es otra cada día y la traducción por máquina nunca la tendría. Es una
 * etiqueta completa y no media frase: «Desde el» suelto salía «De la part de» en francés.
 */
export const closedSinceLabel = ({ state }: { state: ClosedState }): string =>
  state === 'unlisted' ? 'Publicado por última vez:' : 'Cambio detectado:'
