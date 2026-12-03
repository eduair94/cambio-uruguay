// Lectura de `bankosbrandinfos` (lo escribe el job del backend `currency-bankos-brands`): qué es
// cada comercio de /descuentos-con-tarjeta-uruguay. Un mapa brandId → { summary, tags } por proceso,
// con TTL de 30 min (el job corre una vez por día). Si la base falla, el mapa vacío: la página
// sigue andando sin resúmenes, nunca se cae por esto.
import { connectDb } from './db'
import { BankosBrandInfoModel } from '../models/BankosBrandInfo'
import {
  toBrandInfoPublic,
  type BrandInfoPublic,
  type BrandSummary,
  type BrandSummaryMap,
} from '../../utils/bankosBrandSummary'

const TTL_MS = 30 * 60 * 1000
const FAILURE_TTL_MS = 60 * 1000
let cache: { map: Map<string, BrandSummary>; ts: number; ttl: number } | null = null
let inflight: Promise<Map<string, BrandSummary>> | null = null

async function loadMap(): Promise<Map<string, BrandSummary>> {
  await connectDb()
  const rows = await BankosBrandInfoModel.find(
    { status: 'ok' },
    { brandId: 1, summary: 1, tags: 1, _id: 0 }
  )
    .lean()
    .maxTimeMS(8000)
  const map = new Map<string, BrandSummary>()
  for (const row of rows as Array<{ brandId?: string; summary?: string | null; tags?: string[] }>) {
    if (!row.brandId || typeof row.summary !== 'string' || !row.summary.trim()) continue
    map.set(row.brandId, {
      summary: row.summary.trim(),
      tags: Array.isArray(row.tags) ? row.tags.filter(t => typeof t === 'string').slice(0, 4) : [],
    })
  }
  return map
}

/** brandId → { summary, tags } de las marcas con ficha "ok". Nunca tira: sin base, mapa vacío. */
export async function getBrandSummaryMap(): Promise<BrandSummaryMap> {
  if (cache && Date.now() - cache.ts < cache.ttl) return cache.map
  if (!inflight) {
    inflight = loadMap()
      .then(map => {
        cache = { map, ts: Date.now(), ttl: TTL_MS }
        return map
      })
      .catch(err => {
        console.warn('[bankos-brand-info] read failed:', (err as Error)?.message || err)
        const map = cache?.map ?? new Map<string, BrandSummary>()
        cache = { map, ts: Date.now(), ttl: FAILURE_TTL_MS }
        return map
      })
      .finally(() => {
        inflight = null
      })
  }
  return inflight
}

/** La ficha pública de UNA marca, o null si no tiene ficha "ok". */
export async function getBrandInfoPublic(brandId: string): Promise<BrandInfoPublic | null> {
  await connectDb()
  const doc = await BankosBrandInfoModel.findOne(
    { brandId, status: 'ok' },
    { _id: 0, __v: 0, createdAt: 0, updatedAt: 0, model: 0, confidence: 0 }
  )
    .lean()
    .maxTimeMS(8000)
  return toBrandInfoPublic(doc)
}
