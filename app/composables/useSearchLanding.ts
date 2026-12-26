import { DIRECTORIOS_HUB } from '~/utils/directorios'
import type { PageCrumb } from '~/utils/pageSeo'
import { ROBOTS_INDEXABLE } from '~/utils/robotsMeta'
import {
  landingAt,
  landingDescription,
  landingIndexable,
  type SearchLanding,
} from '~/utils/searchLandings/core'

/** The search page at this address, or a 404: an unknown place is not an empty directory. */
export function useSearchLanding(landings: readonly SearchLanding[]): SearchLanding {
  const landing = landingAt(landings, useRoute().path)
  if (!landing) throw createError({ statusCode: 404, statusMessage: 'Page Not Found', fatal: true })
  return landing
}

/** The trail a search page shows and declares: home, directories, its directory, itself. */
export function searchLandingParents(directory: PageCrumb): PageCrumb[] {
  return [{ label: DIRECTORIOS_HUB.label, path: DIRECTORIOS_HUB.path }, directory]
}

/**
 * Head of a directory opened as a search page. `items` are the adverts on screen; a failed read
 * answers 503, so a crawler comes back instead of indexing an empty list.
 */
export function useSearchLandingSeo(options: {
  landing: SearchLanding
  /** The directory it filters, as a breadcrumb. */
  directory: PageCrumb
  tag: string
  total: () => number
  failed: () => boolean
  items: () => readonly { name: string; path: string }[]
}) {
  const { landing } = options
  const route = useRoute()
  if (import.meta.server && options.failed()) {
    const event = useRequestEvent()
    if (event) {
      setResponseStatus(event, 503)
      useResponseHeader('cache-control').value = 'no-store, max-age=0'
    }
  }
  usePageSeo(() => {
    const description = landingDescription(landing, options.total())
    return {
      path: landing.path,
      title: landing.title,
      description,
      crumb: landing.name,
      parents: searchLandingParents(options.directory),
      type: 'website',
      card: { title: landing.name, subtitle: 'Avisos de hoy y cuánto se pide', tag: options.tag },
      robots:
        options.failed() || landingIndexable(route.query, options.total())
          ? ROBOTS_INDEXABLE
          : 'noindex, follow',
      graph: [
        {
          '@type': 'CollectionPage',
          name: landing.name,
          description,
          url: `https://cambio-uruguay.com${landing.path}`,
          mainEntity: {
            '@type': 'ItemList',
            numberOfItems: options.items().length,
            itemListElement: options.items().map((item, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              name: item.name,
              url: `https://cambio-uruguay.com${item.path}`,
            })),
          },
        },
      ],
    }
  })
}
