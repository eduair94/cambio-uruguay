import { PhoneModelModel } from '../../models/PhoneModel'
import { pricewatchHistory } from '../../utils/priceHistory'
import { PhoneMetaModel } from '../../models/PhoneMeta'
import { connectDb } from '../../utils/db'
import {
  PHONE_DETAIL_PROJECTION,
  PHONE_LIST_PROJECTION,
  PHONE_META_KEY,
  PHONE_SLUG_RE,
  phoneIsStale,
  phoneModelProjection,
  phonePublishable,
  phoneSiblings,
  type PhoneDetailResponse,
  type PhoneListModel,
  type PhoneMetaDoc,
  type PhoneModelDoc,
} from '../../../utils/phones'

/**
 * One model's own page for `/celulares-uruguay/<modelo>`.
 *
 * A malformed slug 404s BEFORE touching the database — same rule
 * `app/server/api/property-nearby/[operation]/[key].get.ts` and `app/server/api/equipar/[categoria]
 * .get.ts` already follow: a request shape that could never match a document should never spend a
 * database round trip finding that out.
 *
 * A database failure is NOT the same as "no such model" — mirrors `app/server/api/cars/ficha/
 * [key].get.ts` and `app/server/api/rentals/ficha/[key].get.ts`: it answers 503 with
 * `cache-control: no-store` (never cached as a false negative), while only a well-formed slug with no
 * matching document is a genuine 404. The route still SERVES a model whose current NEW price is not
 * publishable (an ambiguous split, a stale run, too few offers) — the page decides what to show for
 * that — but reports it via `publishable`/`stale` rather than pretending the model does not exist.
 */
export default defineEventHandler(async (event): Promise<PhoneDetailResponse> => {
  const slug = String(getRouterParam(event, 'modelo') || '')
  if (!PHONE_SLUG_RE.test(slug)) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 404, statusMessage: 'Model not found' })
  }

  let meta: Pick<PhoneMetaDoc, 'generatedAt' | 'usdUyu'> | null
  let model: PhoneModelDoc | null
  let siblingDocs: PhoneListModel[]
  try {
    await connectDb()
    const [metaRow, doc] = await Promise.all([
      PhoneMetaModel.findOne({ key: PHONE_META_KEY }).select({ generatedAt: 1, usdUyu: 1 }).lean(),
      PhoneModelModel.findOne({ slug }).select(PHONE_DETAIL_PROJECTION).lean(),
    ])
    meta = metaRow as unknown as Pick<PhoneMetaDoc, 'generatedAt' | 'usdUyu'> | null
    model = doc as unknown as PhoneModelDoc | null
    siblingDocs = model
      ? ((await PhoneModelModel.find({ brand: model.brand, key: { $ne: model.key } })
          .select(PHONE_LIST_PROJECTION)
          .lean()) as unknown as PhoneListModel[])
      : []
  } catch (error) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({
      statusCode: 503,
      statusMessage: 'Modelo no disponible por ahora',
      cause: error,
    })
  }

  if (!model) {
    setResponseHeader(event, 'cache-control', 'no-store')
    throw createError({ statusCode: 404, statusMessage: 'Model not found' })
  }

  const today = new Date().toISOString().slice(0, 10)
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=900, s-maxage=900, stale-while-revalidate=86400'
  )
  // La variación del propio aviso, por oferta: la serie del modelo que ya publica esta ficha se mueve
  // también cuando entra o sale un vendedor, así que no dice si ESTE vendedor bajó su precio.
  const projected = phoneModelProjection(model)
  const history = await pricewatchHistory(
    projected.offers.map(offer => offer.listingId ?? '').filter(Boolean)
  ).catch(() => new Map())
  projected.offers = projected.offers.map(offer =>
    offer.listingId && history.has(offer.listingId)
      ? { ...offer, priceHistory: history.get(offer.listingId)! }
      : offer
  )

  return {
    generatedAt: meta?.generatedAt ?? '',
    usdUyu: meta?.usdUyu ?? 0,
    model: projected,
    stale: phoneIsStale(model.lastSeen, today),
    publishable: phonePublishable(model, today),
    siblings: phoneSiblings(siblingDocs, model, today),
  }
})
