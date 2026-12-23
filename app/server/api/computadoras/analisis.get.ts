import { PC_CACHE_CONTROL, pcData } from '../../utils/pcData'
import type { PcAnalysisResponse } from '../../../utils/pcAnalysis'

/** El análisis de `/analisis-computadoras-uruguay`: un documento que arma el job. Acá no se calcula nada. */
export default defineEventHandler(async (event): Promise<PcAnalysisResponse> => {
  try {
    const { analysis } = await pcData()
    setResponseHeader(
      event,
      'cache-control',
      analysis && !import.meta.dev ? PC_CACHE_CONTROL : 'no-store'
    )
    return { status: analysis ? 'ok' : 'preparing', analysis }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return { status: 'unavailable', analysis: null }
  }
})
