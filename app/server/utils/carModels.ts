// Los modelos de auto usado con página propia y sus marcas, para la portada de modelos, la página de
// cada marca y los enlaces de una página a otra. Son las mismas fotos que lee cada página
// (`carmarketsnapshots`, una por modelo, que el job de autos reescribe cada hora), sin sus tablas.
import type { PublicCarMarketSnapshot } from '../../utils/carsPublic'
import type { CarModelIndexRow } from '../../utils/carModelPage'
import { carBrandSlug } from '../../utils/cars'
import {
  carModelBrands,
  plainCarName,
  type CarBrandModels,
  type CarSmallModel,
} from '../../utils/carBrandPage'
import { CarMarketSnapshotModel } from '../models/CarMarketSnapshot'
import { loadCarCatalogMeta } from './cars'
import { connectDb } from './db'
import { ttlCached } from './ttlCache'

const FIELDS = [
  'slug',
  'brand',
  'brandSlug',
  'model',
  'listings',
  'photo',
  'offer.fromUsd',
  'offer.medianUsd',
  'offer.body',
  'offer.yearFrom',
  'offer.yearTo',
] as const

export interface CarModelsIndex {
  generatedAt: string | null
  /** Todos los que tienen página, de mayor a menor cantidad de avisos. */
  models: CarModelIndexRow[]
  brands: CarBrandModels[]
  /** Por marca, los modelos con muy pocos avisos para tener página. */
  small: ReadonlyMap<string, CarSmallModel[]>
}

export function carModelIndexRow(snapshot: PublicCarMarketSnapshot): CarModelIndexRow {
  const { slug, brand, brandSlug, model, listings, offer, photo } = snapshot
  return {
    slug,
    brand,
    brandSlug,
    model,
    listings,
    fromUsd: offer?.fromUsd ?? null,
    medianUsd: offer?.medianUsd ?? null,
    body: offer?.body ?? null,
    photo: photo ?? null,
    yearFrom: offer?.yearFrom ?? null,
    yearTo: offer?.yearTo ?? null,
  }
}

export const loadCarModelsIndex = ttlCached<CarModelsIndex>(
  'car-models',
  async () => {
    await connectDb()
    const [docs, meta] = await Promise.all([
      CarMarketSnapshotModel.find({ 'snapshot.version': 1 })
        .select({
          _id: 0,
          generatedAt: 1,
          ...Object.fromEntries(FIELDS.map(field => [`snapshot.${field}`, 1])),
        })
        .maxTimeMS(5_000)
        .lean(),
      loadCarCatalogMeta(),
    ])
    const models = docs
      .map(doc => carModelIndexRow(doc.snapshot as PublicCarMarketSnapshot))
      .sort((a, b) => b.listings - a.listings || a.slug.localeCompare(b.slug))
    // El directorio cuenta por nombre de marca y no trae su slug: sale de los modelos con página.
    const slugs = new Map(
      models.map(row => [plainCarName(row.brand), carBrandSlug(row.brandSlug)])
    )
    const paged = new Set(models.map(row => row.slug))
    const totals = new Map<string, number>()
    const small = new Map<string, CarSmallModel[]>()
    for (const { slug, brand, model, listings } of meta?.models ?? []) {
      totals.set(brand, (totals.get(brand) ?? 0) + listings)
      const brandSlug = slugs.get(plainCarName(brand))
      if (!brandSlug || paged.has(slug)) continue
      small.set(brandSlug, [...(small.get(brandSlug) ?? []), { slug, name: model, listings }])
    }
    return {
      generatedAt: docs[0]?.generatedAt ?? null,
      models,
      brands: carModelBrands(models, totals),
      small,
    }
  },
  () => ({ generatedAt: null, models: [], brands: [], small: new Map() }),
  { ttlMs: 5 * 60 * 1000 }
)
