// GET /api/computadoras/piezas/<pieza>: los modelos de una pieza de PC, cuántos hay en venta de cada
// uno y desde cuánto, para /componentes-pc-uruguay/<pieza>.
import { pcPieceOfSlug, type PcPieceResponse } from '../../../../../utils/pcModels'
import { pcPieceAnswer } from '../../../../../utils/pcPieces'
import { PC_CACHE_CONTROL } from '../../../../utils/pcData'
import { loadPcHub, withModelPhotos } from '../../../../utils/pcHub'

export default defineEventHandler(async (event): Promise<PcPieceResponse> => {
  const piece = pcPieceOfSlug(String(getRouterParam(event, 'pieza') || ''))
  if (!piece) throw createError({ statusCode: 404, statusMessage: 'Part not found' })
  const hub = await loadPcHub().catch(() => null)
  if (!hub) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Parts temporarily unavailable' })
  }
  const answer = pcPieceAnswer(hub, piece)
  setResponseHeader(
    event,
    'cache-control',
    import.meta.dev || answer.status !== 'ok' ? 'no-store' : PC_CACHE_CONTROL
  )
  return { ...answer, models: await withModelPhotos(answer.models) }
})
