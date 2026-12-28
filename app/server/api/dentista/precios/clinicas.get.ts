// Lo que se suma a los precios cargados a mano de /precios-dentista-uruguay: los que el directorio leyó en
// el sitio de cada clínica y lo que encontró la última revisión de los nuestros. La página espera esta
// respuesta para dibujarse: si la base tarda o no contesta, sale con lo cargado a mano.
import { dentalLivePrices } from '../../../../utils/dentalLive'
import type { DentalPublished } from '../../../../utils/dentalPrices'
import { knownDentalChecks, readDentalChecks } from '../../../utils/dentalChecks'
import { negociosCacheControl, readNegocios } from '../../../utils/negocios'

const WAIT_MS = 2_500
/** El job corre todos los días y saca las promociones que vencen: si dejó de correr, no se sabe cuáles. */
const PROMOS_DAYS = 3

/** null si falló o si no llegó a tiempo; la lectura sigue y le sirve al pedido siguiente. */
function inTime<T>(reading: Promise<T>): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout>
  const late = new Promise<null>(resolve => {
    timer = setTimeout(() => resolve(null), WAIT_MS)
  })
  const done = reading.catch(error => {
    console.warn('[dentista] no se pudieron leer los precios', error)
    return null
  })
  return Promise.race([done, late]).finally(() => clearTimeout(timer))
}

export default defineEventHandler(async (event): Promise<DentalPublished> => {
  const [directory, checks] = await Promise.all([
    inTime(readNegocios({ key: 'dentistas' })),
    inTime(readDentalChecks()),
  ])
  setResponseHeader(event, 'cache-control', negociosCacheControl(!!directory && !!checks))
  const age = Date.now() - Date.parse(String(directory?.generatedAt ?? ''))
  const promos = age <= PROMOS_DAYS * 86_400_000
  return {
    live: dentalLivePrices(directory?.entries ?? [], { promos }),
    checks: checks ?? knownDentalChecks(),
  }
})
