// GET /api/bankos/brand-search?q=farmashop&excluir=itau
//
// Qué marcas coinciden con una búsqueda en las que descuentan OTROS emisores que los de
// `excluir`. Lo pide el mapa de /descuentos-con-tarjeta-uruguay sólo cuando las tarjetas elegidas
// no dan ningún comercio para lo que se buscó (ver utils/bankosBrandSearch.ts): devuelve hasta 5
// marcas y el total, en vez de los ~3 MB del catálogo entero que haría falta para contestarlo en
// el navegador.
import { getDiscountCatalog } from '../../utils/bankos'
import { bankosCatalogIndex } from '../../utils/bankosCatalogIndex'
import { getBrandSummaryMap } from '../../utils/bankosBrandInfo'
import { BANKOS_BANKS } from '../../../utils/bankos'
import { reduceBrands, type BrandsRawData } from '../../../utils/bankosBrands'
import { searchBrandsElsewhere, type BrandSearchResult } from '../../../utils/bankosBrandSearch'

const VALID_BANKS = new Set(BANKOS_BANKS.map(b => b.id))
/** Lo que entra en la caja de búsqueda con holgura; más largo no nombra un comercio. */
const MAX_QUERY = 80

export default defineEventHandler(async (event): Promise<BrandSearchResult> => {
  const q = getQuery(event)
  const query = String(q.q ?? '')
    .trim()
    .slice(0, MAX_QUERY)
  const exclude = String(q.excluir ?? '')
    .toLowerCase()
    .split(',')
    .map(s => s.trim())
    .filter(id => VALID_BANKS.has(id))

  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=3600')
  if (!query) return { total: 0, hits: [] }

  const { catalog, bankosData } = await getDiscountCatalog()
  const { brands } = reduceBrands(catalog.data as unknown as BrandsRawData, {})
  // El slug, del catálogo completo como en /api/bankos/brands: un recorte daría otro slug (404).
  const { slugByBrand } = bankosCatalogIndex(catalog.data, bankosData)
  const summaries = await getBrandSummaryMap()
  return searchBrandsElsewhere(
    brands.map(b => ({
      ...b,
      pageSlug: slugByBrand.get(b.brandId) ?? null,
      summary: summaries.get(b.brandId)?.summary ?? null,
      tags: summaries.get(b.brandId)?.tags ?? [],
    })),
    query,
    exclude
  )
})
