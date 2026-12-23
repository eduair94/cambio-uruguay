import { PC_CACHE_CONTROL, pcData } from '../../utils/pcData'
import type { PcAnalysisResponse } from '../../../utils/pcAnalysis'
import { pcImportRows } from '../../../utils/pcImport'

/** El análisis de `/analisis-computadoras-uruguay`, que arma el job, y qué pieza conviene traer. */
export default defineEventHandler(async (event): Promise<PcAnalysisResponse> => {
  try {
    const { analysis, abroad, offers } = await pcData()
    setResponseHeader(
      event,
      'cache-control',
      analysis && !import.meta.dev ? PC_CACHE_CONTROL : 'no-store'
    )
    return {
      status: analysis ? 'ok' : 'preparing',
      analysis,
      abroad: pcImportRows(abroad, offers),
    }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return { status: 'unavailable', analysis: null, abroad: [] }
  }
})
