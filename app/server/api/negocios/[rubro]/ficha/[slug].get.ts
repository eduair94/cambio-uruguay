// La página de un negocio: su ficha entera, con las frases de su sitio, y los más cercanos del rubro.
import { type NegocioFicha, negocioFicha } from '../../../../../utils/negocios'
import { negociosCacheControl, readNegocios, rubroOfRoute } from '../../../../utils/negocios'

export default defineEventHandler(async (event): Promise<NegocioFicha> => {
  const rubro = rubroOfRoute(event)
  const snapshot = await readNegocios(rubro)
  if (!snapshot) throw createError({ statusCode: 503, statusMessage: 'Sin datos por el momento' })
  const ficha = negocioFicha(snapshot, getRouterParam(event, 'slug') ?? '')
  if (!ficha) throw createError({ statusCode: 404, statusMessage: 'Negocio desconocido' })
  setResponseHeader(event, 'cache-control', negociosCacheControl(true))
  return ficha
})
