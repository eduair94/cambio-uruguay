import { ComputerCatalogModel } from '../../models/ComputerCatalog'
import { ComputerComparableModel } from '../../models/ComputerComparable'
import { connectDb } from '../../utils/db'
import { readComputerPreview } from '../../utils/computadorasPreview'
import { withFacebookComparables } from '../../utils/listingComparables'
import { COMPUTER_ROW_PROJECTION, computerAvisoSlugValid } from '../../../utils/computadoras'
import type {
  ComputerPublicComparableGroup,
  ComputerPublicListing,
} from '../../../utils/computadorasPublic'
import { computerComparableGroups, computerComparedWith } from '../../../utils/computerComparables'
import type { ComparablesResponse } from '../../../utils/listingComparables'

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
      groups = await withFacebookComparables(
        computerComparableGroups(slug, ids, stored, new Set(listed.map(row => String(row.slug))))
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
