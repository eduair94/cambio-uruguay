import {
  carCompareQuestionHeading,
  carQuestionHeading,
  carQuestionSlugValid,
  type CarQuestionCriteria,
  type CarQuestionLink,
} from '../../utils/carQuestions'
import type { PublicCarCatalogMeta } from '../../utils/carsPublic'
import { CarQuestionModel, type CarQuestionDoc } from '../models/CarQuestion'
import { loadCarCatalogMeta } from './cars'
import { connectDb } from './db'

/** Sin corrida en este tiempo las cifras ya no son «las de hoy»: la página se sale del índice. */
const STALE_MS = 10 * 86_400_000
const INDEX_TTL_MS = 10 * 60_000
const RELATED_MAX = 6

export interface CarQuestionEntry extends CarQuestionLink {
  kind: CarQuestionDoc['kind']
  criteria: CarQuestionCriteria | null
  models: string[]
  asks: number
  analyzedAt: string
  indexable: boolean
}

type NamedModels = Map<string, { brand: string; model: string }>

const namesOf = (meta: PublicCarCatalogMeta | null): NamedModels =>
  new Map((meta?.models ?? []).map(({ slug, brand, model }) => [slug, { brand, model }]))

export const carQuestionModelName = (names: NamedModels, slug: string | null): string | null => {
  const found = slug ? names.get(slug) : undefined
  return found ? `${found.brand} ${found.model}` : null
}

export const carQuestionFresh = (doc: Pick<CarQuestionDoc, 'analyzedAt' | 'indexable'>): boolean =>
  doc.indexable && Date.now() - new Date(doc.analyzedAt).getTime() < STALE_MS

function entryOf(doc: CarQuestionDoc, names: NamedModels): CarQuestionEntry | null {
  if (!carQuestionSlugValid(doc.slug)) return null
  let label: string
  if (doc.kind === 'compare') {
    const compared = doc.models.map(slug => carQuestionModelName(names, slug))
    if (compared.includes(null)) return null
    label = carCompareQuestionHeading(compared as string[])
  } else {
    if (!doc.criteria) return null
    const name = carQuestionModelName(names, doc.criteria.model)
    if (doc.criteria.model && !name) return null
    label = carQuestionHeading(doc.criteria, name)
  }
  return {
    slug: doc.slug,
    label,
    total: doc.kind === 'search' ? (doc.summary?.total ?? 0) : null,
    kind: doc.kind,
    criteria: doc.criteria,
    models: doc.models,
    asks: doc.asks,
    analyzedAt: new Date(doc.analyzedAt).toISOString(),
    indexable: carQuestionFresh(doc),
  }
}

let cache: { entries: CarQuestionEntry[]; names: NamedModels; expires: number } | null = null

/** Todas las preguntas publicables, la más repetida primero. */
export async function loadCarQuestionIndex() {
  if (cache && cache.expires > Date.now()) return cache
  await connectDb()
  const [docs, meta] = await Promise.all([
    CarQuestionModel.find({ indexable: true })
      .select({ _id: 0, 'summary.models': 0, 'summary.years': 0, 'summary.sellers': 0 })
      .maxTimeMS(5_000)
      .lean<CarQuestionDoc[]>(),
    loadCarCatalogMeta(),
  ])
  const names = namesOf(meta)
  const entries = docs
    .map(doc => entryOf(doc, names))
    .filter((entry): entry is CarQuestionEntry => entry !== null && entry.indexable)
    .sort(
      (a, b) => b.asks - a.asks || (b.total ?? 0) - (a.total ?? 0) || a.slug.localeCompare(b.slug)
    )
  cache = { entries, names, expires: Date.now() + INDEX_TTL_MS }
  return cache
}

export const publicQuestionLink = ({ slug, label, total }: CarQuestionEntry): CarQuestionLink => ({
  slug,
  label,
  total,
})

/** Cuántos requisitos (o modelos) comparten dos preguntas. */
function closeness(
  entry: CarQuestionEntry,
  doc: Pick<CarQuestionDoc, 'criteria' | 'models'>
): number {
  const models = doc.criteria?.model ? [doc.criteria.model] : doc.models
  const own = entry.criteria?.model ? [entry.criteria.model] : entry.models
  const shared = own.filter(slug => models.includes(slug)).length * 3
  if (!entry.criteria || !doc.criteria) return shared
  const keys = ['transmission', 'fuel', 'body', 'priceMax', 'yearMin'] as const
  return (
    shared +
    keys.filter(key => entry.criteria![key] !== null && entry.criteria![key] === doc.criteria![key])
      .length
  )
}

export const relatedCarQuestions = (
  entries: readonly CarQuestionEntry[],
  doc: Pick<CarQuestionDoc, 'slug' | 'criteria' | 'models'>
): CarQuestionLink[] =>
  entries
    .filter(entry => entry.slug !== doc.slug)
    .map(entry => ({ entry, score: closeness(entry, doc) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, RELATED_MAX)
    .map(({ entry }) => publicQuestionLink(entry))
