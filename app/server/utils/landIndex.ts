import type { H3Event } from 'h3'
import type { LandCard, LandCoverage } from '../../utils/land'
import type { LandIndex } from '../../utils/landSearch'
import { foldSearchText } from '../../utils/bankosSearch'
import { LandCatalogModel, LandMetaModel } from '../models/LandCatalog'
import { connectDb } from './db'
import {
  LAND_CARD_PICTURES,
  landCard,
  landCoverage,
  landZone,
  type StoredLand,
  type StoredLandMeta,
} from './landPublic'

/**
 * The land directory in memory: the light part of ~10.000 adverts and their texts to search in (some
 * 30 MB), read once per publication of the job. A search, its facets and its map are then one pass over
 * it (utils/landSearch.ts), without a query per facet waiting on a busy database.
 *
 * Nobody waits for a new publication: while it loads, the previous one answers. Only the first request
 * of a process waits.
 */
export interface LandCatalog extends LandIndex {
  byKey: ReadonlyMap<string, LandCard>
  coverage: LandCoverage
  /** Every word of each advert, folded, by its key. */
  texts: ReadonlyMap<string, string>
}

/** How often a process asks whether the job published again (one small document). */
const CHECK_MS = 60_000
const META = { key: 'uy-land' }
const BATCH = 500
/** Adverts worked on without a pause: between two turns the process answers other requests. */
const TURN = 100

/** ISO days and keys: plain order, no rules of any language. */
const later = (a: string, b: string) => (a === b ? 0 : a > b ? 1 : -1)

/** The rows are dropped as they are read: only their card and their words stay. */
async function build(
  rows: Iterable<StoredLand> | AsyncIterable<StoredLand>,
  meta: StoredLandMeta
): Promise<LandCatalog | null> {
  const read: Array<{ card: LandCard; rank: number }> = []
  const texts = new Map<string, string>()
  for await (const row of rows) {
    const card = landCard(row)
    read.push({ card, rank: row.rank ?? 0 })
    const { title, place, within, department, address, sellerName } = card
    texts.set(
      card.key,
      foldSearchText(
        [title, row.description, place, within, department, address, sellerName].join(' ')
      )
    )
    if (read.length % TURN === 0) await new Promise(resolve => setImmediate(resolve))
  }
  if (!read.length) return null
  // The order the job gives them: most adverts tie, and there the newest goes first.
  read.sort(
    (a, b) =>
      b.rank - a.rank || later(b.card.freshAt, a.card.freshAt) || later(a.card.key, b.card.key)
  )
  const cards = read.map(({ card }) => card)
  return {
    rows: cards,
    byKey: new Map(cards.map(card => [card.key, card])),
    zones: new Map((meta.zones ?? []).map(zone => [zone.key, landZone(zone)])),
    coverage: landCoverage(meta, cards),
    texts,
  }
}

let current: LandCatalog | null = null
let checkedAt = 0
let loading: Promise<LandCatalog | null> | null = null

async function load(): Promise<LandCatalog | null> {
  await connectDb()
  const meta = (await LandMetaModel.findOne(META)
    .select({ _id: 0 })
    .maxTimeMS(10_000)
    .lean()) as StoredLandMeta | null
  checkedAt = Date.now()
  if (!meta || current?.coverage.generatedAt === meta.generatedAt) return current
  const rows = LandCatalogModel.aggregate<StoredLand>([
    {
      $addFields: {
        photos: { $size: { $ifNull: ['$images', []] } },
        pictures: { $slice: [{ $ifNull: ['$images', []] }, LAND_CARD_PICTURES] },
      },
    },
    { $project: { _id: 0, hash: 0, images: 0, history: 0, publicContact: 0 } },
  ])
    .option({ maxTimeMS: 30_000 })
    .cursor({ batchSize: BATCH })
  current = (await build(rows, meta)) ?? current
  return current
}

/** `null` until the job publishes for the first time. */
export async function readLandCatalog(): Promise<LandCatalog | null> {
  const preview = await previewFile()
  if (preview) return preview.catalog
  if (current && Date.now() - checkedAt < CHECK_MS) return current
  loading ??= load().finally(() => {
    loading = null
  })
  if (!current) return loading
  loading.catch(error => {
    // The one in memory carries its own date; the next request tries again.
    checkedAt = Date.now()
    console.error('[land] the new publication could not be read', error)
  })
  return current
}

/** The catalogue or a 503: a reader and a crawler come back instead of keeping an empty directory. */
export async function landCatalogFor(event: H3Event): Promise<LandCatalog | null> {
  try {
    return await readLandCatalog()
  } catch (error) {
    throw landUnavailable(event, error)
  }
}
export function landUnavailable(event: H3Event, cause: unknown) {
  console.error('[land] unavailable', cause)
  setResponseHeader(event, 'cache-control', 'no-store')
  return createError({
    statusCode: 503,
    statusMessage: 'Land directory is temporarily unavailable',
    cause,
  })
}

/** The adverts that carry every word of `q` in any of their texts; null when nothing was written. */
export function landWords(q: string, { texts }: LandCatalog): ReadonlySet<string> | null {
  const terms = foldSearchText(q).split(' ').filter(Boolean).slice(0, 8)
  if (!terms.length) return null
  const found = new Set<string>()
  for (const [key, text] of texts) if (terms.every(term => text.includes(term))) found.add(key)
  return found
}

/** The whole row, for the advert's own page. */
export async function readLandRow(key: string): Promise<StoredLand | null> {
  const preview = await previewFile()
  if (preview) return preview.rows.find(row => row.key === key) ?? null
  await connectDb()
  return (await LandCatalogModel.findOne({ key })
    .select({ _id: 0, hash: 0 })
    .maxTimeMS(10_000)
    .lean()) as StoredLand | null
}

// --- Preview -------------------------------------------------------------------------------------

/**
 * `{ rows, meta }` from a dry run of the job instead of the database, whose local address is the one of
 * production. Only in `nuxt dev`: the production build drops this branch.
 */
let preview: Promise<{ rows: StoredLand[]; catalog: LandCatalog | null }> | null = null
async function previewFile() {
  if (!import.meta.dev || !process.env.LAND_PREVIEW_FILE) return null
  preview ??= import('node:fs/promises').then(async ({ readFile }) => {
    const file = JSON.parse(await readFile(process.env.LAND_PREVIEW_FILE!, 'utf8')) as {
      rows: StoredLand[]
      meta: StoredLandMeta
    }
    // As if it had just been read: the freshness window must not empty it.
    const today = new Date().toISOString()
    for (const row of file.rows) row.lastSeen = today
    return { rows: file.rows, catalog: await build(file.rows, file.meta) }
  })
  return preview
}
