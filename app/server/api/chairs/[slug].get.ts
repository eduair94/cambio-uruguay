import { ChairCatalogMetaModel } from '../../models/ChairCatalogMeta'
import { ChairCatalogProductModel } from '../../models/ChairCatalogProduct'
import { connectDb } from '../../utils/db'
import { facebookPublishedAt } from '../../utils/facebookDates'
import { pricewatchHistory } from '../../utils/priceHistory'
import type { ChairCatalogMeta, ChairCatalogProduct } from '../../../utils/chairCatalog'
import { facebookItemIdFromUrl } from '../../../utils/facebookItem'

export interface ChairDetailResponse {
  product: ChairCatalogProduct | null
  meta: ChairCatalogMeta | null
  /** Chairs in the same category and price band, for "otras opciones". */
  related: ChairCatalogProduct[]
  /**
   * Live chair that took over this one's offers. Set only when this chair has not been seen for
   * {@link STALE_DAYS} days: a store renamed the product, the identity changed, and the old URL
   * would otherwise keep showing a month-old price as today's.
   */
  successor?: string
}

/** Same window as the directory and the sitemap. */
const STALE_DAYS = 7

/** One chair: every offer, its price history, the evidence behind its rating. */
export default defineEventHandler(async (event): Promise<ChairDetailResponse> => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
  )
  const slug = String(getRouterParam(event, 'slug') || '').trim()
  if (!slug) return { product: null, meta: null, related: [] }

  try {
    await connectDb()
    const [product, meta] = await Promise.all([
      ChairCatalogProductModel.findOne({ slug })
        .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0, reviewFingerprint: 0 })
        .lean(),
      ChairCatalogMetaModel.findOne({ key: 'uy-desk-chairs' })
        .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
        .lean(),
    ])
    if (!product) return { product: null, meta: (meta as any) ?? null, related: [] }

    const typed = product as unknown as ChairCatalogProduct
    const cutoff = new Date(Date.now() - STALE_DAYS * 86_400_000).toISOString().slice(0, 10)

    // American Mesh retitled "Silla oficina Smart 2 operativo aluminio" on 2/11/2026; the same store
    // product (same offer id) now lives under another slug, and this one froze with its old price.
    // The offer id is the store's own product id, so sharing one is the same thing on sale.
    if ((typed.lastSeen || '') < cutoff) {
      const offerIds = (typed.offers ?? []).map(offer => offer.id).filter(Boolean)
      const successor = offerIds.length
        ? ((await ChairCatalogProductModel.findOne({
            slug: { $ne: slug },
            lastSeen: { $gte: cutoff },
            'offers.id': { $in: offerIds },
          })
            .select({ _id: 0, slug: 1 })
            .lean()) as { slug?: string } | null)
        : null
      if (successor?.slug) {
        return { product: null, meta: null, related: [], successor: successor.slug }
      }
    }

    const median = typed.price?.median ?? 0
    const related = median
      ? ((await ChairCatalogProductModel.find({
          slug: { $ne: slug },
          // A chair nobody sells any more is not an option to buy instead.
          lastSeen: { $gte: cutoff },
          category: typed.category,
          'price.median': { $gte: Math.round(median * 0.5), $lte: Math.round(median * 1.8) },
        })
          // Card fields only. The related strip renders a photo, a name, a rating and a price;
          // shipping six whole chair documents to draw six cards was most of this response.
          .select({
            _id: 0,
            slug: 1,
            name: 1,
            category: 1,
            stars: 1,
            ratingCount: 1,
            // Without it the related card cannot tell a grade from a handful of opinions.
            confidence: 1,
            price: 1,
            sellers: 1,
            'images.url': 1,
            'images.alt': 1,
          })
          .sort({ stars: -1, sellers: -1 })
          .limit(6)
          .lean()) as unknown as ChairCatalogProduct[])
      : []

    // La variación por aviso, cruzada con `pricewatchoffers` por el id del aviso. Opcional: si falla,
    // la ficha sale igual, con la serie del producto que ya publicaba. Y cuándo se publicó cada aviso
    // de Facebook (`facebookPublishedAt` no tira nunca).
    const offers = typed.offers ?? []
    const [history, dates] = await Promise.all([
      pricewatchHistory(offers.map(offer => offer.id)).catch(() => new Map()),
      facebookPublishedAt(offers.flatMap(offer => facebookItemIdFromUrl(offer.url) ?? [])),
    ])
    typed.offers = offers.map(offer => {
      const publishedAt = dates.get(facebookItemIdFromUrl(offer.url) ?? '')
      return {
        ...offer,
        ...(history.has(offer.id) && { priceHistory: history.get(offer.id)! }),
        ...(publishedAt && { publishedAt }),
      }
    })

    return { product: typed, meta: (meta as any) ?? null, related }
  } catch {
    return { product: null, meta: null, related: [] }
  }
})
