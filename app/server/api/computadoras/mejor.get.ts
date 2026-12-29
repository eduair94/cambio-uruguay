// GET /api/computadoras/mejor?modelo=gpu:rtx-3060&estado=nuevo&precio=640: si por ese precio (dólares)
// hay otra pieza mejor. Sin `precio` parte del aviso más barato de los que cierran con los demás.
import { pcIsRole, PC_SLUG } from '../../../utils/pcBuilder'
import { pcBetterForModel, type PcBetterPick, type PcBetterResponse } from '../../../utils/pcBetter'
import { withFacebookCovers } from '../../utils/facebookCovers'
import { PC_CACHE_CONTROL } from '../../utils/pcData'
import { loadPcHub } from '../../utils/pcHub'

/** Más que la placa más cara; lo que se pase de acá es un error de tipeo. */
const MAX_USD = 50_000

export default defineEventHandler(async (event): Promise<PcBetterResponse> => {
  const query = getQuery(event)
  const key = String(query.modelo ?? '')
  const role = key.split(':')[0]!
  const price = query.precio === undefined ? null : Number(query.precio)
  if (
    !PC_SLUG.test(key) ||
    !pcIsRole(role) ||
    role === 'case' ||
    (price !== null && !(price > 0 && price <= MAX_USD))
  )
    throw createError({ statusCode: 400, statusMessage: 'Bad request' })
  const hub = await loadPcHub().catch(() => null)
  if (!hub?.offers.length) {
    setResponseHeader(event, 'cache-control', 'no-store')
    return { status: hub ? 'preparing' : 'unavailable', answer: null }
  }
  const answer = pcBetterForModel(
    hub.pool,
    hub.pieces.get(role)?.offers.get(key) ?? [],
    query.estado === 'usado' ? 'used' : 'new',
    price
  )
  setResponseHeader(event, 'cache-control', import.meta.dev ? 'no-store' : PC_CACHE_CONTROL)
  if (!answer) return { status: 'ok', answer: null }
  // Una sola lectura de fotos para todas las elegidas.
  const picks = [...answer.picks, ...answer.used, ...(answer.stretch ? [answer.stretch] : [])]
  const offers = await withFacebookCovers(
    picks.map(pick => pick.offer),
    { link: 'url', photo: 'image' }
  )
  const covered = new Map(picks.map((pick, index) => [pick, { ...pick, offer: offers[index]! }]))
  const of = (pick: PcBetterPick) => covered.get(pick)!
  return {
    status: 'ok',
    answer: {
      ...answer,
      picks: answer.picks.map(of),
      used: answer.used.map(of),
      stretch: answer.stretch && of(answer.stretch),
    },
  }
})
