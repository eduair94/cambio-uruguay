// GET /api/bankos/brand-info/<brandId> → la ficha completa de UNA marca (BrandInfoPublic).
//
// Una línea, descripción, etiquetas, sitio, Instagram, fotos del sitio propio (se enlazan con
// "Foto: <sourceName>", nunca se re-alojan), dirección del JSON-LD y las fuentes. Armada campo por
// campo (utils/bankosBrandSummary#toBrandInfoPublic): ni `status`, ni `model`, ni `confidence`.
// 404 si la marca no tiene ficha "ok" (no encontrada, todavía sin leer, o id desconocido).
import { getBrandInfoPublic } from '../../../utils/bankosBrandInfo'
import type { BrandInfoPublic } from '../../../../utils/bankosBrandSummary'

export default defineEventHandler(async (event): Promise<BrandInfoPublic> => {
  const brandId = String(getRouterParam(event, 'brandId', { decode: true }) || '').trim()
  if (!brandId || brandId.length > 120) {
    throw createError({ statusCode: 400, statusMessage: 'Marca inválida' })
  }
  const info = await getBrandInfoPublic(brandId)
  if (!info) throw createError({ statusCode: 404, statusMessage: 'Sin ficha para esta marca' })
  setResponseHeader(event, 'Cache-Control', 'public, max-age=600, s-maxage=3600')
  return info
})
