import { DIRECTORIOS_HUB } from '~/utils/directorios'
import type { ClosedPage } from '~/utils/closedPages'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'

/** Título, descripción y migas de una página de cerrados; con filtros, página 2 o vacía, noindex. */
export function useClosedPageSeo(page: ClosedPage, hidden: () => boolean) {
  const route = useRoute()
  usePageSeo(() => ({
    path: page.path,
    title: page.title,
    description: page.description,
    crumb: page.rubro === 'alquileres' ? 'Alquilados y retirados' : 'Vendidos y retirados',
    parents: [
      { label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path },
      { label: page.crumb, path: page.live },
    ],
    type: 'website',
    card: { subtitle: 'Cuánto pedía y cuánto estuvo publicado', tag: 'DIRECTORIO' },
    robots: hidden() || Object.keys(route.query).length > 0 ? 'noindex, follow' : ROBOTS_INDEXABLE,
  }))
}
