// Las ofertas de piezas, la grilla de armados y el análisis, en memoria del proceso.
//
// Son ~4.000 filas (3,3 MB) que el job reescribe una vez por hora. Las tres rutas las filtran, las
// cuentan y las cruzan enteras, y leerlas de a poco obligaría a escribir cada regla de
// compatibilidad dos veces (una para Mongo y otra para el navegador): se leen juntas cada cinco
// minutos y el resto es una función pura de `utils/pcBuilder.ts` y `utils/pcOffers.ts`.
import { ComputerMetaModel } from '../models/ComputerMeta'
import { ComputerPartOfferModel } from '../models/ComputerPartOffer'
import type { PcAnalysis } from '../../utils/pcAnalysis'
import type { PcStockPhotos } from '../../utils/pcModels'
import {
  PC_ABROAD_ID,
  PC_ANALYSIS_ID,
  PC_BUILDS_ID,
  PC_PHOTOS_ID,
  type PcBuildGrid,
  type PcStoredOffer,
  type PcUsPrice,
} from '../../utils/pcBuilder'
import { PC_OFFERS_FRESH_DAYS, pcWithFacts } from '../../utils/pcOffers'
import { readComputerPreview } from './computadorasPreview'
import { connectDb } from './db'

const TTL_MS = 5 * 60_000
/** Un precio de EE.UU. se relee cada 4 u 8 días. */
const ABROAD_FRESH_DAYS = 14
const dayAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10)

export interface PcData {
  generatedAt: string
  offers: PcStoredOffer[]
  grid: PcBuildGrid | null
  analysis: PcAnalysis | null
  abroad: PcUsPrice[]
  /** Una foto de producto por pieza (`classes/computadoras/modelPhotos.ts`). */
  photos: PcStockPhotos
}
type PhotoBook = { photos?: Record<string, { image?: string }> } | null
const stockOf = (book: PhotoBook): PcStockPhotos =>
  Object.fromEntries(
    Object.entries(book?.photos ?? {}).flatMap(([slug, photo]) =>
      photo?.image ? [[slug, photo.image]] : []
    )
  )

const bundle = (
  offers: PcStoredOffer[],
  grid: PcBuildGrid | null,
  analysis: PcAnalysis | null,
  abroad: readonly PcUsPrice[],
  photos: PcStockPhotos = {}
): PcData => ({
  generatedAt: grid?.generatedAt ?? analysis?.generatedAt ?? '',
  offers,
  grid,
  analysis,
  abroad: abroad.filter(row => row.day >= dayAgo(ABROAD_FRESH_DAYS)),
  photos,
})

async function readPcData(): Promise<PcData> {
  const file = await readComputerPreview()
  if (file) return bundle(file.partOffers, file.builds, file.analysis, file.abroad)
  await connectDb()
  const [offers, metas] = await Promise.all([
    ComputerPartOfferModel.find({ lastSeen: { $gte: dayAgo(PC_OFFERS_FRESH_DAYS) } })
      .select({ _id: 0, __v: 0 })
      .maxTimeMS(10_000)
      .lean(),
    ComputerMetaModel.find({
      key: { $in: [PC_BUILDS_ID, PC_ANALYSIS_ID, PC_ABROAD_ID, PC_PHOTOS_ID] },
    })
      .select({ _id: 0, key: 1, meta: 1 })
      .maxTimeMS(5_000)
      .lean(),
  ])
  const meta = (key: string) =>
    (metas as unknown as { key: string; meta?: unknown }[]).find(doc => doc.key === key)?.meta ??
    null
  return bundle(
    pcWithFacts(offers as unknown as PcStoredOffer[]),
    meta(PC_BUILDS_ID) as PcBuildGrid | null,
    meta(PC_ANALYSIS_ID) as PcAnalysis | null,
    (meta(PC_ABROAD_ID) as { prices?: PcUsPrice[] } | null)?.prices ?? [],
    stockOf(meta(PC_PHOTOS_ID) as PhotoBook)
  )
}

let cached: { at: number; data: Promise<PcData> } | null = null

/** Los pedidos que llegan juntos comparten la lectura; una que falla no queda guardada. */
export function pcData(): Promise<PcData> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.data
  const data = readPcData()
  const entry = { at: Date.now(), data }
  cached = entry
  data.catch(() => {
    if (cached === entry) cached = null
  })
  return data
}

export const PC_CACHE_CONTROL = 'public, max-age=300, s-maxage=300, stale-while-revalidate=86400'
