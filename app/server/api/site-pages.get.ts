// Las páginas de un tema del menú (o de todos), con su bajada y el orden por visitas, para
// /paginas/<tema> y /paginas (`utils/sitePages.ts`).
//
// POR QUÉ UNA RUTA y no importar todo en la página: las bajadas (`utils/pageBlurbs.generated.ts`)
// son ~50 KB de texto de las ~290 páginas, y una página de tema muestra entre 6 y 40.
//
// El orden sale del documento PÚBLICO `sitetoppages` (`server/utils/topPagesOrder.ts`): un dato
// ausente, mal formado o de más de tres días vuelve como "sin orden" y la página ordena A–Z.
//
// Cacheada una hora: las páginas cambian con un deploy y el orden, una vez por día.
import { PAGE_BLURBS } from '../../utils/pageBlurbs.generated'
import { NAV_SECTIONS } from '../../utils/siteNav'
import {
  SECTION_SLUGS,
  pageReadOrder,
  type SitePageRow,
  type SitePagesData,
  type SitePagesTopic,
} from '../../utils/sitePages'
import { readTopPagesOrder } from '../utils/topPagesOrder'

const rowsBySection = new Map<string, SitePageRow[]>(
  NAV_SECTIONS.map(section => [
    section.id,
    section.entries
      .filter(entry => !!entry.to)
      .map(entry => ({
        to: entry.to!,
        labelKey: entry.labelKey,
        icon: entry.icon,
        section: section.id,
        keywords: entry.keywords ?? [],
        blurb: PAGE_BLURBS[entry.to!] ?? '',
      })),
  ])
)
const allRows = [...rowsBySection.values()].flat()
const topics: SitePagesTopic[] = NAV_SECTIONS.map(section => ({
  id: section.id,
  slug: SECTION_SLUGS[section.id] ?? section.id,
  titleKey: section.titleKey,
  blurbKey: section.blurbKey,
  icon: section.icon,
  cluster: section.cluster,
  count: rowsBySection.get(section.id)?.length ?? 0,
}))

export default defineEventHandler(async (event): Promise<SitePagesData> => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400'
  )
  const tema = getQuery(event).tema
  const rows = (typeof tema === 'string' && rowsBySection.get(tema)) || allRows
  const read = pageReadOrder(await readTopPagesOrder(), Date.now())
  // El puesto es entre TODAS las páginas del sitio (el de /paginas-mas-visitadas), pero sólo viaja
  // el de las páginas que esta respuesta lista: las otras ~600 rutas no le sirven a la página.
  const listed = new Set(rows.map(row => row.to))
  const ranks: Record<string, number> = {}
  read.order.forEach((path, i) => {
    if (listed.has(path)) ranks[path] = i + 1
  })
  return {
    rows,
    topics,
    ranks,
    rising: read.rising.filter(path => listed.has(path)),
    asOf: read.order.length ? read.asOf : null,
  }
})
