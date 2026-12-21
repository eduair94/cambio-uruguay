// La segunda fuente del buscador de descuentos: el snapshot diario de Tengui (`kinguisnapshots`).
//
// Tiene su propio reloj y su propio estado, aparte de Bankos: una puede estar viva y la otra
// atrasada. Nunca lanza — si la base no contesta se sirve la última lectura buena de este proceso,
// y si no hay ninguna el catálogo sigue con Bankos solo.
import { connectDb } from './db'
import { KinguiSnapshotModel } from '../models/KinguiSnapshot'
import type { KinguiData } from '../../utils/discountCatalog'
import type { KinguiSourceState } from '../../utils/bankos'

export interface KinguiSource {
  data: KinguiData | null
  state: KinguiSourceState
  generatedAt: string | null
  /**
   * El bloque de tarjetas emitidas en el exterior, crudo como lo guarda el job. No entra en la
   * fusión con Bankos: lo normaliza `utils/foreignCards.ts` para su propia página.
   */
  foreign?: unknown
}

export const KINGUI_STALE_AFTER_DAYS = 3
export const KINGUI_EXPIRED_AFTER_DAYS = 14

const TTL_MS = 30 * 60 * 1000
const RETRY_MS = 5 * 60 * 1000
const DB_TIMEOUT_MS = 8000
const DAY_MS = 24 * 60 * 60 * 1000

/** Qué estado le toca a un snapshot según su edad. Puro, para probarlo sin base. */
export function kinguiStateFor(generatedAt: string | null, now: number): KinguiSourceState {
  const at = generatedAt ? Date.parse(generatedAt) : NaN
  if (!Number.isFinite(at)) return 'missing'
  const days = (now - at) / DAY_MS
  if (days > KINGUI_EXPIRED_AFTER_DAYS) return 'expired'
  return days > KINGUI_STALE_AFTER_DAYS ? 'stale' : 'ok'
}

let cache: { source: KinguiSource; until: number } | null = null
let pending: Promise<KinguiSource> | null = null

async function read(): Promise<KinguiSource> {
  await connectDb()
  // Sin `raw` (la copia entera del registro de origen, la mitad del documento) ni las listas que
  // esta proyección no usa.
  const doc = await KinguiSnapshotModel.findOne(
    { key: 'latest' },
    {
      _id: 0,
      generatedAt: 1,
      'data.products': 1,
      'data.foreignProducts': 1,
      'data.brands.id': 1,
      'data.brands.name': 1,
      'data.brands.description': 1,
      'data.brands.category': 1,
      'data.brands.subcategory': 1,
      'data.brands.subcategories': 1,
      'data.brands.logoUrl': 1,
      'data.brands.rating': 1,
      'data.brands.reviewCount': 1,
      'data.brands.priceLevel': 1,
      'data.brands.points': 1,
      'data.brands.website': 1,
      'data.brands.instagram': 1,
      'data.brands.firstSeenAt': 1,
      'data.brands.offers': 1,
      'data.brands.bankosBrandId': 1,
      'data.brands.officialListings': 1,
      'data.brands.officialExclusions': 1,
    }
  )
    .lean()
    .maxTimeMS(DB_TIMEOUT_MS)
  if (!doc?.data || !Array.isArray(doc.data.brands) || !doc.data.brands.length) {
    return { data: null, state: 'missing', generatedAt: null }
  }
  const generatedAt = doc.generatedAt ? new Date(doc.generatedAt).toISOString() : null
  const state = kinguiStateFor(generatedAt, Date.now())
  const usable = state === 'ok' || state === 'stale'
  return {
    data: usable ? { brands: doc.data.brands, products: doc.data.products ?? [] } : null,
    state,
    generatedAt,
    foreign: usable ? (doc.data.foreignProducts ?? null) : null,
  }
}

/** El snapshot de Tengui, memoizado 30 minutos por proceso. Nunca lanza. */
export async function getKinguiSource(): Promise<KinguiSource> {
  if (cache && Date.now() < cache.until) return cache.source
  pending ??= read()
    .then(source => {
      cache = { source, until: Date.now() + TTL_MS }
      return source
    })
    .catch(error => {
      console.warn('Tengui: no se pudo leer kinguisnapshots:', (error as Error)?.message)
      // Una lectura anterior buena vale más que nada: se sigue sirviendo y se reintenta pronto.
      const previous = cache?.source
      const source: KinguiSource = previous?.data
        ? { ...previous, state: kinguiStateFor(previous.generatedAt, Date.now()) }
        : { data: null, state: 'error', generatedAt: null }
      if (source.state === 'expired') {
        source.data = null
        source.foreign = null
      }
      cache = { source, until: Date.now() + RETRY_MS }
      return source
    })
    .finally(() => {
      pending = null
    })
  return pending
}

/** Sólo para pruebas. */
export function resetKinguiSourceCache(): void {
  cache = null
  pending = null
}
