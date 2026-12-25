import { ComputerCatalogModel } from '../../models/ComputerCatalog'
import { ComputerComparableModel } from '../../models/ComputerComparable'
import { ComputerMetaModel } from '../../models/ComputerMeta'
import { connectDb } from '../../utils/db'
import { readComputerPreview } from '../../utils/computadorasPreview'
import { withDirectoryTotals, withFacebookComparables } from '../../utils/listingComparables'
import { pcData } from '../../utils/pcData'
import {
  COMPUTER_FRESH_DAYS_FALLBACK,
  COMPUTER_META_ID,
  COMPUTER_ROW_PROJECTION,
  computerAvisoSlugValid,
  computerMatch,
  computerNormalizeQuery,
} from '../../../utils/computadoras'
import type {
  ComputerPublicComparableGroup,
  ComputerPublicListing,
  ComputerPublicMetaDoc,
} from '../../../utils/computadorasPublic'
import {
  computerComparableGroups,
  computerComparedWith,
  computerGroupDirectory,
} from '../../../utils/computerComparables'
import type { ComparablesDirectory, ComparablesResponse } from '../../../utils/listingComparables'
import { PC_PARTS_PATH } from '../../../utils/pcBuilder'
import { pcOfferMatches, pcOffersQuery } from '../../../utils/pcOffers'

/** Cuántos avisos muestra hoy el directorio con esos filtros, contados con su propia regla. */
async function directoryTotal({ path, query }: ComparablesDirectory): Promise<number> {
  if (path === PC_PARTS_PATH) {
    const wanted = pcOffersQuery(query)
    return (await pcData()).offers.filter(offer => pcOfferMatches(offer, wanted)).length
  }
  const doc = (await ComputerMetaModel.findOne({ key: COMPUTER_META_ID })
    .select({ _id: 0, 'meta.freshDays': 1 })
    .maxTimeMS(5_000)
    .lean()) as unknown as ComputerPublicMetaDoc | null
  return ComputerCatalogModel.countDocuments(
    computerMatch(
      computerNormalizeQuery(query),
      new Date().toISOString().slice(0, 10),
      doc?.meta?.freshDays ?? COMPUTER_FRESH_DAYS_FALLBACK
    )
  ).maxTimeMS(5_000)
}

/**
 * Los avisos con los que se comparó el precio de UNA computadora o pieza (`?aviso=<slug>`): la
 * muestra exacta que guardó la corrida, no una búsqueda parecida. Los códigos son los de la ficha: 404
 * sin tocar la base si el slug es imposible, 503 con `no-store` si la base no contesta.
 */
export default defineEventHandler(async (event): Promise<ComparablesResponse> => {
  const slug = String(getQuery(event).aviso ?? '')
  const notFound = () => createError({ statusCode: 404, statusMessage: 'Aviso no encontrado' })
  if (!computerAvisoSlugValid(slug)) throw notFound()
  setResponseHeader(event, 'x-robots-tag', 'noindex')

  if (import.meta.dev && process.env.COMPUTADORAS_PREVIEW_FILE) {
    const file = await readComputerPreview().catch(() => null)
    setResponseHeader(event, 'cache-control', 'no-store')
    const computer = file?.items.find(item => item.slug === slug)
    if (!file || !computer) throw notFound()
    return {
      priceUsd: computer.priceUsd,
      groups: computerComparableGroups(
        slug,
        computerComparedWith(computer).ids,
        file.comparables,
        new Set(file.items.map(item => item.slug))
      ),
    }
  }

  let computer: ComputerPublicListing | null
  let groups: ComparablesResponse['groups'] = []
  try {
    await connectDb()
    computer = (await ComputerCatalogModel.findOne({ slug })
      .select(COMPUTER_ROW_PROJECTION)
      .maxTimeMS(5_000)
      .lean()) as unknown as ComputerPublicListing | null
    const ids = computer ? computerComparedWith(computer).ids : []
    if (ids.length) {
      const stored = (await ComputerComparableModel.find({ id: { $in: ids } })
        .select({ _id: 0 })
        .maxTimeMS(5_000)
        .lean()) as unknown as ComputerPublicComparableGroup[]
      const slugs = stored.flatMap(group => (group.items ?? []).map(item => item.slug))
      const listed = await ComputerCatalogModel.find({ slug: { $in: slugs } })
        .select({ _id: 0, slug: 1 })
        .maxTimeMS(5_000)
        .lean()
      groups = await withDirectoryTotals(
        await withFacebookComparables(
          computerComparableGroups(slug, ids, stored, new Set(listed.map(row => String(row.slug))))
        ),
        group => computerGroupDirectory(group.id),
        directoryTotal
      )
    }
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Comparables no disponibles por ahora',
      cause: error,
    })
  }
  if (!computer) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw notFound()
  }
  setResponseHeader(event, 'cache-control', 'public, max-age=60, s-maxage=300')
  return { priceUsd: computer.priceUsd, groups }
})
