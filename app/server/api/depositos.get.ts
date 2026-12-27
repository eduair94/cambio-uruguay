import {
  depositoEmpty,
  depositoList,
  depositoNormalize,
  depositoOpOf,
  type DepositoResponse,
} from '../../utils/depositos'
import { readDepositoIndex } from '../utils/depositoIndex'

/**
 * El listado de `/depositos-y-galpones-en-alquiler-uruguay` (`?op=alquiler`) y el de venta: una
 * propiedad por fila, con filtros y paginado, sobre lo que hay en memoria. Un fallo de base es la forma
 * vacía con `status: 'unavailable'` y `no-store`, para que no quede cacheada diez minutos.
 */
export default defineEventHandler(async (event): Promise<DepositoResponse> => {
  const raw = getQuery(event) as Record<string, unknown>
  const query = depositoNormalize(raw)
  try {
    const index = await readDepositoIndex()
    if (!index) {
      setResponseHeader(event, 'cache-control', 'no-store')
      return depositoEmpty(query, 'preparing')
    }
    const today = new Date().toISOString().slice(0, 10)
    const answer = depositoList(index, query, depositoOpOf(raw.op), today)
    setResponseHeader(
      event,
      'cache-control',
      answer.status === 'ok'
        ? 'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
        : 'no-store'
    )
    return answer
  } catch (error) {
    console.error('[depositos] sin lectura', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    return depositoEmpty(query, 'unavailable')
  }
})
