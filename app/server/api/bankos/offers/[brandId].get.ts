// GET /api/bankos/offers/<brandId> → las condiciones completas de los beneficios de una marca.
//
// La lista de /descuentos-con-tarjeta-uruguay viaja con lo justo para resolver «cuánto me toca» y
// ordenar (`brandFacts` en /api/bankos/discounts). Las condiciones, las bases y la vigencia pesan
// —hay marcas con ocho párrafos por oferta— y sólo las lee quien abre «Condiciones y reportar un
// error», así que se piden acá, de a una marca. El armado vive en `brandOffersDetail`.
import { brandOffersDetail, getDiscountCatalog } from '../../../utils/bankos'
import type { BrandOffersResponse } from '../../../../utils/discountOffers'

// El id de Bankos lleva los signos del nombre (`guapa!`, `pet+`, `bbcburger&sushi`,
// `farmaciaasociacionespañola`: 18 marcas el 21/12/2026), así que se decodifica y se excluye sólo lo
// que no puede ser parte de una ruta. Con `[\w-]` esas marcas contestaban 400 y «Condiciones y
// reportar un error» quedaba vacío. Misma forma que `BANKOS_LOCATION_ID_RE`.
const BRAND_ID = /^[\p{L}\p{N}][^\s/?#\\,\p{Cc}]{0,79}$/u

export default defineEventHandler(async (event): Promise<BrandOffersResponse> => {
  const brandId = String(getRouterParam(event, 'brandId', { decode: true }) ?? '')
  if (!BRAND_ID.test(brandId)) throw createError({ statusCode: 400, statusMessage: 'Bad brand id' })

  const { catalog, sources } = await getDiscountCatalog()
  const detail = brandOffersDetail(catalog.data, brandId)
  if (!detail) throw createError({ statusCode: 404, statusMessage: 'Brand not found' })

  setResponseHeader(event, 'Cache-Control', 'public, max-age=300, s-maxage=1800')
  return { brandId, brandName: detail.brandName, sources, issuers: detail.issuers }
})
