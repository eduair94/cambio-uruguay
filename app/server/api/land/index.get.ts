import {
  LAND_PER_PAGE,
  landNormalizeQuery,
  type LandListResponse,
  type LandQuery,
  type LandZone,
} from '../../../utils/land'
import { landEmptyFacets, landPageOf, landSearch } from '../../../utils/landSearch'
import { multiFilterList } from '../../../utils/multiFilter'
import { directoryPageCount } from '../../../utils/pageWithinResults'
import { landCatalogFor, landWords } from '../../utils/landIndex'

/** The place a search of lots is about, when it names a single one. */
function landSearchedZone(
  { zona, tipo }: LandQuery,
  zones: ReadonlyMap<string, LandZone>
): LandZone | null {
  const keys = multiFilterList(zona)
  if (keys.length !== 1 || (tipo && !multiFilterList(tipo).includes('terreno'))) return null
  return zones.get(keys[0]!) ?? null
}

/** `/terrenos-en-venta-uruguay` and `/oportunidades-terrenos-uruguay`: a page of a search. */
export default defineEventHandler(async (event): Promise<LandListResponse> => {
  const query = landNormalizeQuery(getQuery(event))
  const catalog = await landCatalogFor(event)
  if (!catalog) {
    setResponseHeader(event, 'cache-control', 'no-store')
    return {
      status: 'preparing',
      items: [],
      total: 0,
      page: 1,
      pages: 1,
      perPage: LAND_PER_PAGE,
      facets: landEmptyFacets(),
      zone: null,
      coverage: null,
    }
  }
  const words = landWords(query.q, catalog)
  const { rows, facets } = landSearch(catalog, query, {
    now: Date.now(),
    words,
  })
  const pages = directoryPageCount(rows.length, LAND_PER_PAGE)
  const page = Math.min(query.pagina, pages)
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=120')
  return {
    status: 'ok',
    items: landPageOf(rows, page),
    total: rows.length,
    page,
    pages,
    perPage: LAND_PER_PAGE,
    facets,
    zone: landSearchedZone(query, catalog.zones),
    coverage: catalog.coverage,
  }
})
