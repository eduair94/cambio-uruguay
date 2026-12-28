import { CarNewCatalogModel } from '../../models/CarCatalog'
import { CarCatalogMetaModel } from '../../models/CarCatalogMeta'
import { loadCarNewCatalogMeta } from '../../utils/cars'
import { carSafePicture } from '../../../utils/cars'
import type { PublicCarListing } from '../../../utils/carsPublic'
import { EV_MODELS, evOffers, evWatch, type EvLive } from '../../../utils/electricCarCompare'

let cache: { expires: number; offers: EvLive } | null = null

/**
 * What the 0 km adverts ask today for each version of /comparar-autos-electricos-uruguay, a photo of
 * each model, the units sold and whether an importer changed its page (currency-autos-electricos).
 * Without a catalogue it answers empty: the page has the importers' prices.
 */
export default defineEventHandler(async (event): Promise<EvLive> => {
  try {
    if (!cache || cache.expires < Date.now()) {
      // The meta connects to the database and is null once nobody has renewed the catalogue.
      const meta = await loadCarNewCatalogMeta()
      const rows = meta
        ? await CarNewCatalogModel.find({
            marketSlug: { $in: EV_MODELS.map(model => model.slug) },
            lastSeen: {
              $gte: new Date(Date.now() - meta.freshDays * 86_400_000).toISOString(),
            },
          })
            .select({
              _id: 0,
              marketSlug: 1,
              title: 1,
              trim: 1,
              priceUsd: 1,
              source: 1,
              picture: 1,
              fuel: 1,
            })
            .maxTimeMS(5_000)
            .lean<
              Pick<
                PublicCarListing,
                'marketSlug' | 'title' | 'trim' | 'priceUsd' | 'source' | 'picture'
              >[]
            >()
        : []
      // The prices do not depend on it, and the page has the last month written by hand.
      const watched = await CarCatalogMetaModel.findOne({ key: 'uy-ev-compare' })
        .select({ _id: 0, meta: 1 })
        .maxTimeMS(5_000)
        .lean()
        .catch(error => {
          console.error('[ev-compare] daily reading unavailable', error)
          return null
        })
      const offers = evOffers(
        rows.map(row => ({ ...row, picture: carSafePicture(row.source, row.picture) })),
        meta?.lastReadAt ?? null
      )
      cache = { offers: { ...offers, ...evWatch(watched?.meta) }, expires: Date.now() + 300_000 }
    }
    setResponseHeader(event, 'cache-control', 'public, max-age=300, s-maxage=600')
    return cache.offers
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'New cars temporarily unavailable',
      cause: error,
    })
  }
})
