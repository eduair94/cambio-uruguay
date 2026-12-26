// Los modelos de auto usado con página propia que se indexa, para la portada de modelos y los enlaces
// de una página a otra. Son las mismas fotos que lee cada página (`carmarketsnapshots`, una por modelo,
// que el job de autos reescribe cada hora), sin sus tablas.
import type { PublicCarMarketSnapshot } from '../../utils/carsPublic'
import type { CarModelIndexRow, CarModelsIndexResponse } from '../../utils/carModelPage'
import { CAR_MARKET_INDEX_MIN } from '../../utils/cars'
import { CarMarketSnapshotModel } from '../models/CarMarketSnapshot'
import { connectDb } from './db'
import { ttlCached } from './ttlCache'

const FIELDS = [
  'slug',
  'brand',
  'brandSlug',
  'model',
  'listings',
  'offer.fromUsd',
  'offer.medianUsd',
  'offer.body',
] as const

export function carModelIndexRow(snapshot: PublicCarMarketSnapshot): CarModelIndexRow {
  const { slug, brand, brandSlug, model, listings, offer } = snapshot
  return {
    slug,
    brand,
    brandSlug,
    model,
    listings,
    fromUsd: offer?.fromUsd ?? null,
    medianUsd: offer?.medianUsd ?? null,
    body: offer?.body ?? null,
  }
}

export const loadCarModelsIndex = ttlCached<CarModelsIndexResponse>(
  'car-models',
  async () => {
    await connectDb()
    const docs = await CarMarketSnapshotModel.find({
      'snapshot.version': 1,
      'snapshot.listings': { $gte: CAR_MARKET_INDEX_MIN },
    })
      .select({
        _id: 0,
        generatedAt: 1,
        ...Object.fromEntries(FIELDS.map(field => [`snapshot.${field}`, 1])),
      })
      .maxTimeMS(5_000)
      .lean()
    return {
      generatedAt: docs[0]?.generatedAt ?? null,
      models: docs
        .map(doc => carModelIndexRow(doc.snapshot as PublicCarMarketSnapshot))
        .sort((a, b) => b.listings - a.listings || a.slug.localeCompare(b.slug)),
    }
  },
  () => ({ generatedAt: null, models: [] }),
  { ttlMs: 5 * 60 * 1000 }
)
