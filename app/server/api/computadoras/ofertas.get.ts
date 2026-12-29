import { withFacebookCovers } from '../../utils/facebookCovers'
import { PC_CACHE_CONTROL, pcData } from '../../utils/pcData'
import { pcBetterForOffer, pcBetterPool } from '../../../utils/pcBetter'
import {
  pcEmptyOffers,
  pcOffersAnswer,
  pcOffersQuery,
  type PcOffersResponse,
} from '../../../utils/pcOffers'

/**
 * Las ofertas de piezas de PC, con filtros y paginado: el directorio `/componentes-pc-uruguay` y el
 * «Cambiar» del armador. Con `para=<ids>` deja afuera lo que no entra con esas piezas.
 *
 * La base caída es `unavailable` con `no-store`, y sin ofertas todavía, `preparing`: nunca «no hay».
 */
export default defineEventHandler(async (event): Promise<PcOffersResponse> => {
  const raw = getQuery(event) as Record<string, unknown>
  const query = pcOffersQuery(raw)
  try {
    const { offers, generatedAt } = await pcData()
    const around = String(raw.para ?? '')
      .split(',')
      .filter(Boolean)
      .slice(0, 10)
    const answer = pcOffersAnswer(offers, generatedAt, query, around)
    setResponseHeader(
      event,
      'cache-control',
      import.meta.dev || answer.status !== 'ok' ? 'no-store' : PC_CACHE_CONTROL
    )
    const items = await withFacebookCovers(answer.items, { link: 'url', photo: 'image' })
    // El armador (`para`) elige piezas que entran con las suyas: ahí no se sugiere otra.
    if (around.length) return { ...answer, items }
    const pool = pcBetterPool(offers)
    return {
      ...answer,
      items: items.map(offer => ({ ...offer, better: pcBetterForOffer(pool, offer) })),
    }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return pcEmptyOffers(query, 'unavailable')
  }
})
