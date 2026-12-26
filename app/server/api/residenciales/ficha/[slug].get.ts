// La página de un residencial: su ficha, lo que dice su sitio web con la frase que lo prueba, las otras
// casas de la misma red y las más cercanas.
import { type ResidencialFicha, residencialFicha } from '../../../../utils/residenciales'
import {
  readResidenciales,
  readResidencialSite,
  residencialesCacheControl,
} from '../../../utils/residenciales'

export default defineEventHandler(async (event): Promise<ResidencialFicha> => {
  const document = await readResidenciales()
  if (!document) throw createError({ statusCode: 503, statusMessage: 'Sin datos por el momento' })
  const slug = getRouterParam(event, 'slug') ?? ''
  const entry = document.entries.find(item => item.slug === slug)
  if (!entry) throw createError({ statusCode: 404, statusMessage: 'Residencial desconocido' })
  const site = await readResidencialSite(entry)
  setResponseHeader(event, 'cache-control', residencialesCacheControl(true))
  return residencialFicha(document, slug, site)!
})
