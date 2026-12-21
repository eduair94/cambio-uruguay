// Índices derivados del catálogo de descuentos, calculados UNA vez por catálogo.
//
// La página de un local necesita, en cada pedido: la marca del local, sus emisores, si la marca
// tiene página (y con qué slug), los ~4.900 puntos del país para "otros descuentos cerca" y la
// calificación de cada marca. Reducir el catálogo entero por pedido costaba lo mismo que hace la
// ruta de marca; con ~4.900 URLs posibles conviene pagarlo una vez. El catálogo es un objeto nuevo
// cada vez que server/utils/bankos.ts lo vuelve a bajar (30 min), así que un WeakMap sobre ese
// objeto invalida solo.
import { BANKOS_BANK_BY_ID } from '../../utils/bankos'
import { reduceBrands, type BrandRow, type BrandsRawData } from '../../utils/bankosBrands'
import { buildBrandPageIndex, type BrandPageEntry } from '../../utils/bankosBrandPage'
import type { BrandIssuerOffer, CatalogPoint } from '../../utils/bankosBrandDetail'
import type { CatalogPair, OfficialOrigin } from '../../utils/discountCatalog'

export interface BankosCatalogPoint extends CatalogPoint {
  rating: number | null
  /** El local lo aporta Tengui. Ausente = local de Bankos. */
  source?: 'kingui'
  /** La dirección que publica la fuente del local, si la trae (Bankos no la trae). */
  sourceAddress?: string | null
  /** La ficha del local en Google Maps, si la fuente la trae (o la presta a un local de Bankos). */
  mapsUrl?: string | null
  /** Opiniones del local con su cantidad (Tengui). */
  reviews?: { rating: number | null; count: number } | null
  /** Horario del local como texto (Tengui). */
  hours?: string | null
  /** El local lo agregó la ficha oficial de un emisor. */
  official?: OfficialOrigin | null
}

export interface BankosCatalogIndex {
  pageIndex: BrandPageEntry[]
  slugByBrand: Map<string, string>
  rowByBrand: Map<string, BrandRow>
  ratingByBrand: Map<string, number | null>
  offersByBrand: Map<string, BrandIssuerOffer[]>
  points: BankosCatalogPoint[]
  pointById: Map<string, BankosCatalogPoint>
  /** `bankId\nbrandId` → los únicos locales donde vale ese par (alcance o ficha oficial). */
  onlyAt: Map<string, Set<string>>
}

const scopeKey = (bankId: string, brandId: string) => `${bankId}\n${brandId}`

/**
 * Los emisores que descuentan EN ESTE LOCAL: los de la marca menos los pares que valen sólo en
 * otros locales (una oferta por sucursal, o un emisor cuya ficha oficial no incluye este local).
 */
export function offersAtLocation(
  index: Pick<BankosCatalogIndex, 'offersByBrand' | 'onlyAt'>,
  brandId: string,
  locationId: string
): BrandIssuerOffer[] {
  return (index.offersByBrand.get(brandId) ?? []).filter(
    offer => index.onlyAt.get(scopeKey(offer.bankId, brandId))?.has(locationId) ?? true
  )
}

const memo = new WeakMap<object, BankosCatalogIndex>()

/**
 * Qué marcas tienen página y con qué slug lo decide `pageData` (Bankos solo); lo que la página
 * muestra —locales, emisores, rubros— sale del catálogo completo.
 *
 * Van separados a propósito: con la segunda fuente adentro, la regla «≥4 locales o ≥2 emisores»
 * habilitaría de golpe cientos de páginas nuevas y, en un empate de nombre, le cambiaría el slug a
 * una que ya está indexada. La segunda fuente suma cobertura al buscador, no URLs.
 */
function pageIndexFor(rows: readonly BrandRow[], pageData: BrandsRawData): BrandPageEntry[] {
  const rowByBrand = new Map(rows.map(row => [row.brandId, row]))
  return buildBrandPageIndex(reduceBrands(pageData, {}).brands)
    .map(entry => {
      const row = rowByBrand.get(entry.brandId)
      if (!row) return entry
      return {
        ...entry,
        locations: row.locations,
        issuers: row.offers.length,
        categories: row.categories,
      }
    })
    .sort((a, b) => b.locations - a.locations || a.name.localeCompare(b.name, 'es'))
}

/** De dónde sale un beneficio, sólo cuando no es Bankos solo (la forma de siempre no cambia). */
type PairProvenance = Pick<
  CatalogPair,
  'source' | 'kindUnconfirmed' | 'daysUnconfirmed' | 'onlyLocationIds'
>

const provenance = (
  pair: PairProvenance | undefined
): Pick<BrandIssuerOffer, 'source' | 'kindUnconfirmed' | 'daysUnconfirmed'> => ({
  ...(pair?.source && pair.source !== 'bankos' ? { source: pair.source } : {}),
  ...(pair?.kindUnconfirmed ? { kindUnconfirmed: true } : {}),
  ...(pair?.daysUnconfirmed ? { daysUnconfirmed: true } : {}),
})

const validRating = (n: unknown): number | null =>
  typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null

/**
 * @param data     el catálogo que se muestra (con las dos fuentes).
 * @param pageData el catálogo que decide las páginas de marca (Bankos solo). Omitido = `data`.
 *                 Tiene que ser siempre el mismo para un `data` dado: el índice se memoiza por `data`.
 */
export function bankosCatalogIndex(data: object, pageData: object = data): BankosCatalogIndex {
  const hit = memo.get(data)
  if (hit) return hit

  const raw = data as unknown as BrandsRawData & {
    brands: Record<string, { avgRating?: number }>
    bankBrands: Record<string, Record<string, PairProvenance | undefined>>
    locations: Record<
      string,
      {
        location?: { coordinates?: unknown }
        rating?: unknown
        source?: string
        address?: string | null
        mapsUrl?: string | null
        reviews?: { rating: number | null; count: number } | null
        hours?: string | null
        official?: OfficialOrigin | null
      }
    >
  }
  const reduced = reduceBrands(raw, {})
  const pageIndex =
    pageData === data
      ? buildBrandPageIndex(reduced.brands)
      : pageIndexFor(reduced.brands, pageData as BrandsRawData)
  const slugByBrand = new Map(pageIndex.map(e => [e.brandId, e.slug]))
  const rowByBrand = new Map(reduced.brands.map(b => [b.brandId, b]))

  const ratingByBrand = new Map<string, number | null>()
  for (const [brandId, brand] of Object.entries(raw.brands ?? {})) {
    ratingByBrand.set(brandId, validRating(brand?.avgRating))
  }

  const offersByBrand = new Map<string, BrandIssuerOffer[]>()
  for (const row of reduced.brands) {
    offersByBrand.set(
      row.brandId,
      row.offers.map(offer => {
        const bank = BANKOS_BANK_BY_ID[offer.bankId]
        return {
          bankId: offer.bankId,
          bankName: bank?.name || offer.bankId,
          color: bank?.color || '#666666',
          credit: offer.credit >= 0 ? (reduced.tiers[offer.credit]?.text ?? null) : null,
          debit: offer.debit >= 0 ? (reduced.tiers[offer.debit]?.text ?? null) : null,
          days: offer.days,
          ...provenance(raw.bankBrands?.[offer.bankId]?.[row.brandId]),
        }
      })
    )
  }

  // Los puntos salen de brandLocations (el mismo camino que flattenForBanks), así un local sin
  // marca conocida no aparece.
  const points: BankosCatalogPoint[] = []
  const pointById = new Map<string, BankosCatalogPoint>()
  for (const [brandId, ids] of Object.entries(raw.brandLocations ?? {})) {
    for (const locationId of ids ?? []) {
      const loc = raw.locations?.[locationId]
      const coords = loc?.location?.coordinates
      if (!Array.isArray(coords) || coords.length !== 2) continue
      const lng = Number(coords[0])
      const lat = Number(coords[1])
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
      const point: BankosCatalogPoint = {
        locationId,
        brandId,
        lat,
        lng,
        rating: validRating(loc?.rating),
        ...(loc?.source === 'kingui'
          ? { source: 'kingui' as const, sourceAddress: loc.address || null }
          : {}),
        ...(loc?.mapsUrl ? { mapsUrl: loc.mapsUrl } : {}),
        ...(loc?.reviews ? { reviews: loc.reviews } : {}),
        ...(loc?.hours ? { hours: loc.hours } : {}),
        ...(loc?.official ? { official: loc.official } : {}),
      }
      if (pointById.has(locationId)) continue
      points.push(point)
      pointById.set(locationId, point)
    }
  }

  const onlyAt = new Map<string, Set<string>>()
  for (const [bankId, map] of Object.entries(raw.bankBrands ?? {})) {
    for (const [brandId, pair] of Object.entries(map ?? {})) {
      if (pair?.onlyLocationIds)
        onlyAt.set(scopeKey(bankId, brandId), new Set(pair.onlyLocationIds))
    }
  }

  const index: BankosCatalogIndex = {
    pageIndex,
    slugByBrand,
    rowByBrand,
    ratingByBrand,
    offersByBrand,
    points,
    pointById,
    onlyAt,
  }
  memo.set(data, index)
  return index
}
