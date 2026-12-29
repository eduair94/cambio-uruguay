import { ComputerCatalogModel } from '../../models/ComputerCatalog'
import { computerPreviewToday, readComputerPreview } from '../../utils/computadorasPreview'
import { withFacebookCovers } from '../../utils/facebookCovers'
import { PC_CACHE_CONTROL, pcData } from '../../utils/pcData'
import { withOfferPhotos } from '../../utils/pcHub'
import {
  computerFilterMatches,
  computerFreshFloor,
  computerSortRows,
  computerSpecChips,
} from '../../../utils/computadoras'
import type { ComputerPublicListing } from '../../../utils/computadorasPublic'
import {
  pcBuilderAnswer,
  pcBuilderQuery,
  pcEmptyBuilder,
  pcPartsOf,
  type PcArmed,
  type PcBuilderResponse,
  type PcSlots,
} from '../../../utils/pcBuilder'
import { pcFullTotals } from '../../../utils/pcImport'

/** Contra cuántas PCs usadas se compara, y desde qué parte del total: una mucho más barata es otra compra. */
const ARMED_LIMIT = 3
const ARMED_MIN_SHARE = 0.6

/**
 * El armado de `/armar-pc-uruguay`: el automático sale de la grilla que calculó el job; el que el
 * lector tocó viaja entero en la dirección (`piezas`) y acá sólo se buscan sus ofertas de hoy. Con lo
 * que ya tiene (`tengo`) y nada elegido a mano, se busca en la grilla el mejor resto.
 */
export default defineEventHandler(async (event): Promise<PcBuilderResponse> => {
  const query = pcBuilderQuery(getQuery(event) as Record<string, unknown>)
  try {
    const { offers, grid, abroad } = await pcData()
    const answer = pcBuilderAnswer(offers, grid, query, abroad)
    setResponseHeader(
      event,
      'cache-control',
      import.meta.dev || answer.status !== 'ok' ? 'no-store' : PC_CACHE_CONTROL
    )
    if (!answer.slots) return answer
    const { usd } = pcFullTotals(answer.slots, { used: query })
    return {
      ...answer,
      slots: await withCovers(answer.slots),
      armed: await armedFor(usd).catch(() => []),
    }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return pcEmptyBuilder('unavailable')
  }
})

async function withCovers(slots: PcSlots): Promise<PcSlots> {
  const covered = await withOfferPhotos(Object.values(pcPartsOf(slots)))
  const byId = new Map(covered.map(offer => [offer.id, offer]))
  return Object.fromEntries(
    Object.entries(slots).map(([role, slot]) => [
      role,
      { ...slot, offer: byId.get(slot.offer.id) ?? slot.offer },
    ])
  )
}

/** Las PCs de escritorio usadas que más rinden por esa plata, sin fallas ni moneda deducida. */
async function armedFor(usd: number): Promise<PcArmed[]> {
  if (usd < 100) return []
  const file = await readComputerPreview()
  const match = {
    kind: 'desktop',
    lastSeen: {
      $gte: computerFreshFloor(
        file ? computerPreviewToday(file) : new Date().toISOString().slice(0, 10)
      ),
    },
    priceUsd: { $gte: Math.round(usd * ARMED_MIN_SHARE), $lte: usd },
    currencyInferred: false,
    'faults.0': { $exists: false },
    'performance.approx': false,
  }
  const sort = { 'performance.score': -1, priceUsd: 1, slug: 1 } as const
  const rows = file
    ? computerSortRows(
        file.items.filter(item => computerFilterMatches(match, item)),
        sort
      ).slice(0, ARMED_LIMIT)
    : ((await ComputerCatalogModel.find(match)
        .select({ _id: 0 })
        .sort(sort)
        .limit(ARMED_LIMIT)
        .maxTimeMS(4_000)
        .lean()) as unknown as ComputerPublicListing[])
  const covered = await withFacebookCovers(rows, { link: 'url', photo: 'image' })
  return covered.map(item => ({
    slug: item.slug,
    title: item.title,
    image: item.image,
    price: item.price,
    currency: item.currency,
    priceUsd: item.priceUsd,
    score: item.performance!.score,
    specs: computerSpecChips(item).slice(0, 4),
  }))
}
