// La portada de /negocios-uruguay: cuántos negocios hay en cada rubro y de cuándo es cada lista. Un rubro que
// el job todavía no leyó vuelve en cero y la página lo dice.
import { type NegociosHub, negociosHub } from '../../../utils/negocios'
import { NEGOCIO_RUBROS } from '../../../utils/negociosRubros'
import { negociosCacheControl, readNegocios } from '../../utils/negocios'

export default defineEventHandler(async (event): Promise<NegociosHub> => {
  const hub = negociosHub(NEGOCIO_RUBROS, await Promise.all(NEGOCIO_RUBROS.map(readNegocios)))
  setResponseHeader(event, 'cache-control', negociosCacheControl(!hub.unavailable))
  return hub
})
