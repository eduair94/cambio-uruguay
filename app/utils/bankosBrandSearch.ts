// «¿Y con otra tarjeta?»: la búsqueda del mapa de /descuentos-con-tarjeta-uruguay sobre el catálogo
// entero, para cuando las tarjetas elegidas no dan nada.
//
// El mapa sólo baja los locales de las tarjetas elegidas (pedir el catálogo entero son ~3 MB), así
// que con Itaú buscar «farmashop» daba «Ningún comercio con estos filtros» y la única salida era
// «Sacar «farmashop»»: nada decía que Farmashop sí descuenta con BROU y Santander (medido en
// producción el 21/12/2026). Esta reducción, pura para testearla, es lo que contesta esa pregunta
// desde /api/bankos/brand-search con unas pocas marcas en vez del catálogo.
import { isNonTextToken, matchesSearch, searchHaystack, searchTokens } from './bankosSearch'

export interface BrandSearchRow {
  brandId: string
  name: string
  categories: string[]
  locations: number
  offers: ReadonlyArray<{ bankId: string }>
  pageSlug: string | null
  summary?: string | null
  tags?: readonly string[]
}

export interface BrandSearchHit {
  brandId: string
  name: string
  /** La página de la marca, o null si no tiene (sólo las marcas de Bankos con ≥ 4 locales o 2 emisores). */
  pageSlug: string | null
  /** Los emisores que descuentan en la marca, en el orden del catálogo. */
  bankIds: string[]
  locations: number
}

export interface BrandSearchResult {
  /** Cuántas marcas coinciden en total (las `hits` son las primeras). */
  total: number
  hits: BrandSearchHit[]
}

/** Lo que se busca: el nombre, los rubros y qué es el comercio. Los emisores no: «brou» con Itaú
 * listaría las 1.118 marcas de BROU, y eso ya lo dice el selector de tarjetas. */
function haystackOf(row: BrandSearchRow) {
  return searchHaystack([row.name, ...row.categories, row.summary, ...(row.tags ?? [])])
}

/**
 * Las marcas que coinciden con `query` y en las que NO descuenta ninguno de `excludeBankIds` (los
 * emisores de las tarjetas que la persona ya eligió: si uno descontara, la marca estaría en su
 * mapa y lo que la esconde es otro filtro, que la lista vacía ya ofrece sacar). Primero las de más
 * locales.
 */
export function searchBrandsElsewhere(
  rows: readonly BrandSearchRow[],
  query: string,
  excludeBankIds: readonly string[],
  limit = 5
): BrandSearchResult {
  const tokens = searchTokens(query)
  // Sólo relleno o días («hoy», «sábado»): no nombra nada, y matchearía el catálogo entero.
  if (tokens.every(isNonTextToken)) return { total: 0, hits: [] }
  const exclude = new Set(excludeBankIds)
  const matches = rows.filter(
    row =>
      row.offers.length > 0 &&
      !row.offers.some(o => exclude.has(o.bankId)) &&
      matchesSearch(haystackOf(row), tokens)
  )
  matches.sort((a, b) => b.locations - a.locations || a.name.localeCompare(b.name, 'es'))
  return {
    total: matches.length,
    hits: matches.slice(0, limit).map(row => ({
      brandId: row.brandId,
      name: row.name,
      pageSlug: row.pageSlug,
      bankIds: [...new Set(row.offers.map(o => o.bankId))],
      locations: row.locations,
    })),
  }
}
