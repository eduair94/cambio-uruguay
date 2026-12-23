import { montevideoToday } from '../../../utils/newsletterIssue'
import { CALLS_EMPTY, callsResponse, type CallsResponse } from '../../../utils/publicCalls'
import { cacheCalls, loadCalls } from '../../utils/publicCalls'

/**
 * La lista de /llamados-publicos-uruguay. Si la base falla devuelve la forma vacía con `unavailable` y
 * sin caché: la página lo dice, y el borde no sigue sirviendo un vacío cuando la base vuelve.
 */
export default defineEventHandler(async (event): Promise<CallsResponse> => {
  const today = montevideoToday()
  try {
    const { meta, calls } = await loadCalls(today)
    const response = callsResponse(meta, calls, today)
    if (!response.calls.length) throw new Error('sin llamados abiertos guardados')
    cacheCalls(event)
    return response
  } catch (error) {
    console.error('[llamados] lista:', error)
    setResponseHeader(event, 'cache-control', 'no-store')
    return { ...CALLS_EMPTY, today, unavailable: true }
  }
})
