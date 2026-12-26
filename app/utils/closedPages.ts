// Las páginas de lo que ya no se ofrece, una por directorio: la misma interfaz del directorio (sus
// filtros, su tarjeta, su vista rápida) sobre las copias de lo cerrado. docs/app/AVISOS_VENDIDOS.md.
import type { ClosedRubro } from './closedListings'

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
] as const satisfies readonly ClosedPage[]

export type ClosedPageKey = (typeof CLOSED_PAGES)[number]['key']

export function closedPage(key: string): ClosedPage {
  const found = CLOSED_PAGES.find(item => item.key === key)
  if (!found) throw new Error(`closedPages: no hay página «${key}»`)
  return found
}
