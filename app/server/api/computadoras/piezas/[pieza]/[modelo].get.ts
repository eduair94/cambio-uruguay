// GET /api/computadoras/piezas/<pieza>/<modelo>: un modelo, sus avisos y los que rinden parecido, para
// /componentes-pc-uruguay/<pieza>/<modelo>.
import { pcPieceOfSlug, type PcModelResponse } from '../../../../../utils/pcModels'
import { pcModelAnswer } from '../../../../../utils/pcPieces'
import { withFacebookCovers } from '../../../../utils/facebookCovers'
import { PC_CACHE_CONTROL } from '../../../../utils/pcData'
import { loadPcHub, withModelPhotos } from '../../../../utils/pcHub'

export default defineEventHandler(async (event): Promise<PcModelResponse> => {
  const piece = pcPieceOfSlug(String(getRouterParam(event, 'pieza') || ''))
  const notFound = () => createError({ statusCode: 404, statusMessage: 'Model not found' })
  if (!piece) throw notFound()
  const hub = await loadPcHub().catch(() => null)
  // Una pieza entera sin avisos es una lectura que falta, no un modelo que no existe.
  if (!hub?.pieces.get(piece.role)?.rows.length) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 503, statusMessage: 'Parts temporarily unavailable' })
  }
  const answer = pcModelAnswer(hub, piece, String(getRouterParam(event, 'modelo') || ''))
  if (!answer) throw notFound()
  const [[model], similar, offers] = await Promise.all([
    withModelPhotos([answer.model]),
    withModelPhotos(answer.similar),
    withFacebookCovers(answer.offers, { link: 'url', photo: 'image' }),
  ])
  setResponseHeader(event, 'cache-control', import.meta.dev ? 'no-store' : PC_CACHE_CONTROL)
  return { ...answer, model: model!, similar, offers }
})
