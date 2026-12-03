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

export interface BankosCatalogPoint extends CatalogPoint {
  rating: number | null
}

export interface BankosCatalogIndex {
  pageIndex: BrandPageEntry[]
  slugByBrand: Map<string, string>
  rowByBrand: Map<string, BrandRow>
  ratingByBrand: Map<string, number | null>
  offersByBrand: Map<string, BrandIssuerOffer[]>
  points: BankosCatalogPoint[]
  pointById: Map<string, BankosCatalogPoint>
}

const memo = new WeakMap<object, BankosCatalogIndex>()

const validRating = (n: unknown): number | null =>
  typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null

export function bankosCatalogIndex(data: object): BankosCatalogIndex {
  const hit = memo.get(data)
  if (hit) return hit

  const raw = data as unknown as BrandsRawData & {
    brands: Record<string, { avgRating?: number }>
    locations: Record<string, { location?: { coordinates?: unknown }; rating?: unknown }>
  }
  const reduced = reduceBrands(raw, {})
  const pageIndex = buildBrandPageIndex(reduced.brands)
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
      }
      if (pointById.has(locationId)) continue
      points.push(point)
      pointById.set(locationId, point)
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
  }
  memo.set(data, index)
  return index
}
