// GET /api/bankos/brand-search?q=farmashop&excluir=itau_credit,brou_debit
//
// Qué marcas coinciden con una búsqueda en las que NO descuentan las tarjetas de `excluir` (o sus
// emisores enteros, el pedido viejo). Lo pide el mapa de /descuentos-con-tarjeta-uruguay sólo
// cuando las tarjetas elegidas no dan ningún comercio para lo que se buscó (ver
// utils/bankosBrandSearch.ts): devuelve hasta 5 marcas y el total, en vez de los ~3 MB del
// catálogo entero que haría falta para contestarlo en el navegador.
import { getDiscountCatalog } from '../../utils/bankos'
import { bankosCatalogIndex } from '../../utils/bankosCatalogIndex'
import { getBrandSummaryMap } from '../../utils/bankosBrandInfo'
import { BANKOS_BANKS, BANKOS_CARDS } from '../../../utils/bankos'
import {
  searchBrandsElsewhere,
  type BrandSearchResult,
  type BrandSearchRow,
} from '../../../utils/bankosBrandSearch'

/** Ids de tarjeta («brou_debit», lo que manda la página) o de emisor («brou», el pedido viejo). */
const VALID_EXCLUDE = new Set([...BANKOS_BANKS.map(b => b.id), ...BANKOS_CARDS.map(c => c.id)])
/** Lo que entra en la caja de búsqueda con holgura; más largo no nombra un comercio. */
const MAX_QUERY = 80

/**
 * Las filas con slug y resumen, armadas una vez por catálogo y por mapa de resúmenes: las dos cosas
 * se cachean aparte (catálogo y resúmenes) y devuelven el mismo objeto mientras no cambian, así que
 * cada búsqueda sólo recorre ~2.500 filas en vez de volver a reducir el catálogo entero.
 */
const rowsMemo = new WeakMap<object, { summaries: object; rows: BrandSearchRow[] }>()

export default defineEventHandler(async (event): Promise<BrandSearchResult> => {
  const q = getQuery(event)
  const query = String(q.q ?? '')
    .trim()
    .slice(0, MAX_QUERY)
  const exclude = String(q.excluir ?? '')
    .toLowerCase()
    .split(',')
    .map(s => s.trim())
    .filter(id => VALID_EXCLUDE.has(id))

  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=3600')
  if (!query) return { total: 0, hits: [] }

  const { catalog, bankosData } = await getDiscountCatalog()
  const summaries = await getBrandSummaryMap()
  let memo = rowsMemo.get(catalog.data)
  if (!memo || memo.summaries !== summaries) {
    // El índice ya trae la reducción del catálogo entero (memoizada) y el slug calculado sobre el
    // catálogo completo, como en /api/bankos/brands: un recorte daría otro slug (404).
    const { slugByBrand, rowByBrand } = bankosCatalogIndex(catalog.data, bankosData)
    memo = {
      summaries,
      rows: [...rowByBrand.values()].map(b => ({
        ...b,
        pageSlug: slugByBrand.get(b.brandId) ?? null,
        summary: summaries.get(b.brandId)?.summary ?? null,
        tags: summaries.get(b.brandId)?.tags ?? [],
      })),
    }
    rowsMemo.set(catalog.data, memo)
  }
  return searchBrandsElsewhere(memo.rows, query, exclude)
})
