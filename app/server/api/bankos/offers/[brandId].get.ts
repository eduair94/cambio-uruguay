// GET /api/bankos/offers/<brandId> → las condiciones completas de los beneficios de una marca.
//
// La lista de /descuentos-con-tarjeta-uruguay viaja con lo justo para resolver «cuánto me toca» y
// ordenar (`brandFacts` en /api/bankos/discounts). Las condiciones, las bases y la vigencia pesan
// —hay marcas con ocho párrafos por oferta— y sólo las lee quien abre «Condiciones y reportar un
// error», así que se piden acá, de a una marca. El armado vive en `brandOffersDetail`.
import { brandOffersDetail, getDiscountCatalog } from '../../../utils/bankos'
import type { BrandOffersResponse } from '../../../../utils/discountOffers'

const BRAND_ID = /^[\w-]{1,80}$/

export default defineEventHandler(async (event): Promise<BrandOffersResponse> => {
  const brandId = String(getRouterParam(event, 'brandId') ?? '')
  if (!BRAND_ID.test(brandId)) throw createError({ statusCode: 400, statusMessage: 'Bad brand id' })

  const { catalog, sources } = await getDiscountCatalog()
  const detail = brandOffersDetail(catalog.data, brandId)
  if (!detail) throw createError({ statusCode: 404, statusMessage: 'Brand not found' })

  setResponseHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=1800')
  return { brandId, brandName: detail.brandName, sources, issuers: detail.issuers }
})
