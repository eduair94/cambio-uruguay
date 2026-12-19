// GET /api/bankos/marca/farmashop
//
// Todo lo que necesita la página de UNA marca, en una sola lectura: qué emisores la descuentan y
// con qué texto, dónde están sus locales, y qué otras marcas del mismo rubro puede mirar quien no
// tiene ninguna de esas tarjetas.
//
// Reusa el mismo catálogo cacheado que /api/bankos/discounts y /api/bankos/brands (live primero,
// snapshot del backend si Bankos está caído), y el corte de qué marcas TIENEN página vive en
// utils/bankosBrandPage, compartido con el sitemap y con los tests: una sola definición, o el
// sitemap termina declarando URLs que contestan 404.
//
// Las coordenadas viajan sólo para esta marca — Farmashop son 96 puntos, no los 4.304 del mapa
// general — así que el payload alcanza para dibujar su mapa sin traer el catálogo entero.
import { getDiscountCatalog } from '../../../utils/bankos'
import { bankosCatalogIndex } from '../../../utils/bankosCatalogIndex'
import { cachedBankosAddresses, fillBankosAddresses } from '../../../utils/bankosLocationAddress'
import { shortAddress, similarBrands, type SimilarBrand } from '../../../../utils/bankosBrandDetail'
import type { BrandsRawData } from '../../../../utils/bankosBrands'
import {
  findBrandBySlug,
  brandPageRationale,
  type BrandPageEntry,
} from '../../../../utils/bankosBrandPage'
import { getBrandInfoPublic, getBrandSummaryMap } from '../../../utils/bankosBrandInfo'
import type { BrandInfoPublic } from '../../../../utils/bankosBrandSummary'

export interface BrandOfferDetail {
  bankId: string
  bankName: string
  color: string
  /** El texto del emisor, sin tocar. Null cuando no publica beneficio para ese medio de pago. */
  credit: string | null
  debit: string | null
  /** Días ISO (1 = lunes … 7 = domingo), o null si el catálogo no declara ninguno. */
  days: number[] | null
  /** De dónde sale el beneficio. Ausente = Bankos. */
  source?: 'kingui' | 'both'
  /** La fuente no dice si es crédito o débito: va en los dos, sin confirmar. */
  kindUnconfirmed?: boolean
  /** La fuente no dice qué días rige: `days` null no afirma «todos los días». */
  daysUnconfirmed?: boolean
}

export interface BrandLocation {
  locationId: string
  lat: number
  lng: number
  rating: number | null
  /** Dirección aproximada ya guardada (la calcula la página de cada local); null si todavía no. */
  address: string | null
  /** El local lo aporta Tengui (su dirección es la de esa fuente). Ausente = local de Bankos. */
  source?: 'kingui'
}

export interface BrandSibling {
  slug: string
  name: string
  locations: number
  issuers: number
  /** Qué es el comercio, en una línea (job currency-bankos-brands); null si todavía no se sabe. */
  summary: string | null
}

export interface BankosBrandDetail {
  slug: string
  brandId: string
  name: string
  categories: string[]
  locations: number
  /** Calificación promedio de la marca según el catálogo; null si no trae. */
  avgRating: number | null
  rationale: string
  /** Qué es el comercio, en una línea; null si todavía no se sabe o no se encontró. */
  summary: string | null
  tags: string[]
  /** La ficha completa (descripción, sitio, Instagram, fotos con atribución, dirección), o null. */
  info: BrandInfoPublic | null
  offers: BrandOfferDetail[]
  points: BrandLocation[]
  /** Otras marcas con página del mismo rubro, para que la página no sea un callejón sin salida. */
  siblings: BrandSibling[]
  /** Hasta 6 marcas con página del mismo rubro, primero las de los mismos emisores. */
  similar: SimilarBrand[]
  source: 'live' | 'snapshot' | 'cache'
  generatedAt: string | null
}

const MAX_POINTS = 400
const MAX_SIBLINGS = 12

export default defineEventHandler(async (event): Promise<BankosBrandDetail> => {
  const slug = String(getRouterParam(event, 'slug') || '')
    .trim()
    .toLowerCase()
  if (!slug) throw createError({ statusCode: 400, statusMessage: 'Falta la marca' })

  const { catalog, source, bankosData } = await getDiscountCatalog()
  const raw = catalog.data as unknown as BrandsRawData
  // Qué marcas tienen página lo decide Bankos solo; lo que la página muestra, las dos fuentes.
  const catalogIndex = bankosCatalogIndex(catalog.data, bankosData)
  const index = catalogIndex.pageIndex
  const entry = findBrandBySlug(index, slug)
  // 404 y no una página vacía: una marca que cae del catálogo tiene que dejar de existir como URL,
  // no quedar como una ficha sin datos que Google siga indexando.
  if (!entry)
    throw createError({ statusCode: 404, statusMessage: 'Marca sin descuentos publicados' })

  const row = catalogIndex.rowByBrand.get(entry.brandId)!

  const offers: BrandOfferDetail[] = [...(catalogIndex.offersByBrand.get(entry.brandId) ?? [])]
    // Con débito primero cuando existe: es el beneficio que menos emisores dan y el que la gente
    // no espera. Después por nombre, para que el orden no dependa del catálogo.
    .sort(
      (a, b) => Number(!!b.debit) - Number(!!a.debit) || a.bankName.localeCompare(b.bankName, 'es')
    )

  const locationIds = raw.brandLocations?.[entry.brandId] || []
  const points: BrandLocation[] = []
  for (const id of locationIds.slice(0, MAX_POINTS)) {
    // Misma forma que lee flattenForBanks: `locations[id].location.coordinates` = [lng, lat].
    const point = (raw as any).locations?.[id]
    const coords = point?.location?.coordinates
    if (!Array.isArray(coords) || coords.length !== 2) continue
    const [lng, lat] = coords
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue
    points.push({
      locationId: id,
      lat: Number(lat),
      lng: Number(lng),
      rating: Number.isFinite(point?.rating) && point.rating > 0 ? Number(point.rating) : null,
      // Un local que aporta Tengui ya trae su dirección.
      ...(point?.source === 'kingui'
        ? { address: shortAddress(point.address), source: 'kingui' as const }
        : { address: null }),
    })
  }

  // Las direcciones que ya calculó la página de cada local. Las que faltan se completan de a unas
  // pocas DESPUÉS de contestar, así la lista gana direcciones visita a visita sin hacer esperar.
  // Sólo los locales de Bankos pasan por Google: los otros ya vinieron con dirección.
  const unaddressed = points.filter(p => p.source !== 'kingui')
  const known = await cachedBankosAddresses(unaddressed)
  for (const p of unaddressed) {
    const hit = known.get(p.locationId)
    if (hit?.status === 'ok') p.address = hit.address
  }
  if (known.size < unaddressed.length) {
    // Sin await a propósito: corre en el proceso (servidor Node) después de la respuesta.
    void fillBankosAddresses(unaddressed, known).catch(() => undefined)
  }

  const similar = similarBrands(
    {
      brandId: entry.brandId,
      categories: entry.categories,
      bankIds: row.offers.map(o => o.bankId),
    },
    catalogIndex.pageIndex.map(e => ({
      brandId: e.brandId,
      slug: e.slug,
      name: e.name,
      categories: e.categories,
      locations: e.locations,
      rating: catalogIndex.ratingByBrand.get(e.brandId) ?? null,
      bankIds: (catalogIndex.rowByBrand.get(e.brandId)?.offers ?? []).map(o => o.bankId),
    }))
  )

  const category = entry.categories[0] || null
  const siblings: Omit<BrandSibling, 'summary'>[] = category
    ? index
        .filter(e => e.slug !== entry.slug && e.categories.includes(category))
        .slice(0, MAX_SIBLINGS)
        .map(e => ({ slug: e.slug, name: e.name, locations: e.locations, issuers: e.issuers }))
    : []

  // Qué es el comercio. Una base caída no tumba la página: sin ficha, la página sale como antes.
  const [summaries, info] = await Promise.all([
    getBrandSummaryMap(),
    getBrandInfoPublic(entry.brandId).catch(() => null),
  ])
  const siblingsWithSummary = siblings.map(s => {
    const sib = index.find(e => e.slug === s.slug)
    return { ...s, summary: (sib && summaries.get(sib.brandId)?.summary) ?? null }
  })

  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=3600')

  return {
    slug: entry.slug,
    brandId: entry.brandId,
    name: entry.name,
    categories: entry.categories,
    locations: entry.locations,
    avgRating: catalogIndex.ratingByBrand.get(entry.brandId) ?? null,
    rationale: brandPageRationale(entry as BrandPageEntry),
    summary: info?.summary ?? summaries.get(entry.brandId)?.summary ?? null,
    tags: info?.tags ?? summaries.get(entry.brandId)?.tags ?? [],
    info,
    offers,
    points,
    siblings: siblingsWithSummary,
    similar,
    source,
    generatedAt: catalog.generatedAt,
  }
})
