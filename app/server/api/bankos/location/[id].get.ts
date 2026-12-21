// GET /api/bankos/location/farmashop-001
//
// Todo lo que necesita la página de UN local (/descuentos-con-tarjeta-uruguay/local/<id>): su
// marca, qué emisores la descuentan (el descuento es de la MARCA: el catálogo no trae beneficio por
// local), su punto, una dirección aproximada y las otras marcas con descuento a menos de 1 km.
//
// Misma fuente que /api/bankos/marca/<slug> (catálogo vivo, snapshot del backend si Bankos está
// caído). Un id que no está en el catálogo es 404: la página no puede ser una plantilla vacía.
import { getDiscountCatalog } from '../../../utils/bankos'
import { bankosCatalogIndex, offersAtLocation } from '../../../utils/bankosCatalogIndex'
import { bankosLocationAddress } from '../../../utils/bankosLocationAddress'
import { BANKOS_BANK_BY_ID } from '../../../../utils/bankos'
import {
  BANKOS_LOCATION_ID_RE,
  nearbyOtherBrands,
  shortAddress,
  type BrandIssuerOffer,
} from '../../../../utils/bankosBrandDetail'
import {
  locationPageIndexable,
  resolveLocationAddress,
  type LocationAddress,
} from '../../../../utils/bankosSeo'
import { getBrandInfoPublic } from '../../../utils/bankosBrandInfo'
import { buildLocationPlace, type LocationPlace } from '../../../../utils/bankosLocationPlace'
import type { BrandInfoPublic } from '../../../../utils/bankosBrandSummary'

export interface BankosLocationNearby {
  brandId: string
  name: string
  /** Slug de la página de la marca, o null si la marca no tiene. */
  slug: string | null
  locationId: string
  distanceM: number
  rating: number | null
  categories: string[]
  banks: Array<{ bankId: string; bankName: string; color: string }>
}

export interface BankosLocationDetail {
  locationId: string
  brandId: string
  brandName: string
  /** Slug de la página de la marca, o null si la marca no tiene página propia. */
  brandSlug: string | null
  categories: string[]
  /** Calificación del local, o la promedio de la marca si el local no trae. */
  rating: number | null
  brandRating: number | null
  lat: number
  lng: number
  /** Cuántos locales tiene la marca en el mapa. */
  brandLocations: number
  offers: BrandIssuerOffer[]
  /** Dirección aproximada calculada desde el punto; null si no hay. */
  address: string | null
  /**
   * La dirección que muestra la página: la del comercio si la marca tiene UN local, si no la
   * aproximada (utils/bankosSeo.ts, `resolveLocationAddress`).
   */
  displayAddress: LocationAddress | null
  /** La ficha de la marca (qué es, fotos con fuente, sitio), o null si no tiene ficha aceptada. */
  info: BrandInfoPublic | null
  /** Si la página se indexa: la MISMA regla que usa el sitemap (`locationPageIndexable`). */
  indexable: boolean
  /** El lugar: ficha de Google Maps, opiniones, horario, sitio y la ficha oficial del emisor. */
  place: LocationPlace
  nearby: BankosLocationNearby[]
  source: 'live' | 'snapshot' | 'cache'
  generatedAt: string | null
}

const NEARBY_RADIUS_M = 1000
const NEARBY_LIMIT = 6

export default defineEventHandler(async (event): Promise<BankosLocationDetail> => {
  // Decodificado: el parámetro llega tal cual viene en la URL (`pet%2B-001`), y el id del catálogo
  // es `pet+-001`.
  const id = String(getRouterParam(event, 'id', { decode: true }) || '').trim()
  if (!BANKOS_LOCATION_ID_RE.test(id)) {
    throw createError({ statusCode: 404, statusMessage: 'Local no encontrado' })
  }

  const { catalog, source, bankosData } = await getDiscountCatalog()
  const index = bankosCatalogIndex(catalog.data, bankosData)
  const point = index.pointById.get(id)
  const row = point ? index.rowByBrand.get(point.brandId) : undefined
  // Los emisores que valen EN este local: un par limitado a otros locales (oferta por sucursal o
  // ficha oficial del emisor que no lo incluye) no se cuenta acá.
  const offers = point ? offersAtLocation(index, point.brandId, id) : []
  // Sin emisores no hay nada que contar: un local de una marca que ya no tiene descuento deja de
  // existir como URL, igual que una marca.
  if (!point || !row || !offers.length) {
    throw createError({ statusCode: 404, statusMessage: 'Local no encontrado' })
  }

  const nearby: BankosLocationNearby[] = nearbyOtherBrands(
    point,
    index.points.filter(p => offersAtLocation(index, p.brandId, p.locationId).length),
    NEARBY_RADIUS_M,
    NEARBY_LIMIT
  ).map(n => {
    const other = index.rowByBrand.get(n.brandId)!
    return {
      brandId: n.brandId,
      name: other.name,
      slug: index.slugByBrand.get(n.brandId) ?? null,
      locationId: n.locationId,
      distanceM: n.distanceM,
      rating:
        index.pointById.get(n.locationId)?.rating ?? index.ratingByBrand.get(n.brandId) ?? null,
      categories: other.categories,
      banks: offersAtLocation(index, n.brandId, n.locationId).map(o => ({
        bankId: o.bankId,
        bankName: BANKOS_BANK_BY_ID[o.bankId]?.name ?? o.bankId,
        color: BANKOS_BANK_BY_ID[o.bankId]?.color ?? '#666666',
      })),
    }
  })

  const [address, info] = await Promise.all([
    // Un local que aporta Tengui ya trae su dirección: no se gasta una consulta a Google.
    point.source === 'kingui'
      ? Promise.resolve(shortAddress(point.sourceAddress))
      : bankosLocationAddress(point),
    // Una base caída no tumba la página: sin ficha, la página sale sin "qué es" y con noindex.
    getBrandInfoPublic(point.brandId).catch(() => null),
  ])
  const displayAddress = resolveLocationAddress({
    brandLocations: row.locations,
    brandAddress: info?.address,
    geocodedAddress: address,
  })
  const brandRating = index.ratingByBrand.get(point.brandId) ?? null

  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=3600')

  return {
    locationId: id,
    brandId: point.brandId,
    brandName: row.name,
    brandSlug: index.slugByBrand.get(point.brandId) ?? null,
    categories: row.categories,
    rating: point.rating ?? brandRating,
    brandRating,
    lat: point.lat,
    lng: point.lng,
    brandLocations: row.locations,
    offers,
    address,
    displayAddress,
    info,
    indexable: locationPageIndexable({
      brandSummary: info?.summary,
      address: displayAddress,
      source: point.source,
    }),
    place: buildLocationPlace({
      name: row.name,
      lat: point.lat,
      lng: point.lng,
      point,
      brand: (catalog.data as { brands?: Record<string, object> }).brands?.[point.brandId] ?? null,
    }),
    nearby,
    source,
    generatedAt: catalog.generatedAt,
  }
})
