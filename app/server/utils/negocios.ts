// El directorio de negocios, un documento por rubro, leído de la base una vez cada unos minutos por proceso:
// cambia una vez por día y lo piden la lista, el mapa, cada ficha y el sitemap.
//
// En dev, `NEGOCIOS_PREVIEW_FILE` apunta al JSON `{ [rubro]: documento }` que escribe
// `sync_negocios.ts --dry-run --json=<archivo>`, para mirar las páginas sin base.
import { readFile } from 'node:fs/promises'
import { type H3Event, createError, getQuery, getRouterParam } from 'h3'
import {
  type NegocioZone,
  type NegociosQuery,
  type NegociosSnapshot,
  negocioZone,
  negociosNormalizeQuery,
} from '../../utils/negocios'
import { type NegocioRubro, negocioRubro } from '../../utils/negociosRubros'
import { uruguayToday } from '../../utils/bankosTerms'
import { withDentalPrices } from '../../utils/dentalDirectory'
import { WORKSHOPS_RUBRO, withOfficialServices } from '../../utils/officialServices'
import { BusinessDirectoryModel } from '../models/BusinessDirectory'
import { connectDb } from './db'
import { knownDentalChecks, readDentalChecks } from './dentalChecks'
import { OFFICIAL_REGISTRY, readOfficialChecks } from './officialServices'

const MEMO_MS = 5 * 60_000
const memo = new Map<string, { snapshot: NegociosSnapshot; at: number }>()

const readPreview = async (): Promise<Record<string, NegociosSnapshot> | null> =>
  import.meta.dev && process.env.NEGOCIOS_PREVIEW_FILE
    ? JSON.parse(await readFile(process.env.NEGOCIOS_PREVIEW_FILE, 'utf8'))
    : null

let publishedMemo: { keys: string[]; at: number } | null = null
/** Los rubros que ya tienen documento: distingue «todavía no se leyó» de «la base no contesta» (null). */
export async function publishedNegocios(): Promise<string[] | null> {
  if (publishedMemo && Date.now() - publishedMemo.at < MEMO_MS) return publishedMemo.keys
  try {
    const preview = await readPreview()
    if (!preview) await connectDb()
    const keys = preview ? Object.keys(preview) : await BusinessDirectoryModel.distinct('key')
    publishedMemo = { keys, at: Date.now() }
    return keys
  } catch (error) {
    console.warn('[negocios] no se pudo leer qué rubros hay', error)
    return publishedMemo?.keys ?? null
  }
}

/** null si el job todavía no publicó ese rubro o si la base no contesta y no hay una lectura anterior. */
export async function readNegocios(rubro: Pick<NegocioRubro, 'key'>) {
  const known = memo.get(rubro.key)
  if (known && Date.now() - known.at < MEMO_MS) return known.snapshot
  try {
    const read = (await readPreview())?.[rubro.key] ?? (await readSnapshot(rubro.key))
    if (!read) return null
    const snapshot =
      rubro.key === 'dentistas'
        ? await withGuidePrices(read)
        : rubro.key === WORKSHOPS_RUBRO
          ? withOfficialServices(read, OFFICIAL_REGISTRY, await readOfficialChecks())
          : read
    memo.set(rubro.key, { snapshot, at: Date.now() })
    return snapshot
  } catch (error) {
    console.warn(`[negocios] no se pudo leer ${rubro.key}`, error)
    return known?.snapshot ?? null
  }
}

/** Los dentistas llevan además los precios que cargó a mano la guía de precios. */
async function withGuidePrices(snapshot: NegociosSnapshot): Promise<NegociosSnapshot> {
  const checks = await readDentalChecks().catch(knownDentalChecks)
  return withDentalPrices(snapshot, checks, uruguayToday())
}

async function readSnapshot(key: string): Promise<NegociosSnapshot | null> {
  await connectDb()
  return BusinessDirectoryModel.findOne({ key })
    .select({ _id: 0, key: 1, generatedAt: 1, sweptAt: 1, entries: 1 })
    .lean<NegociosSnapshot>()
}

/** El rubro de la ruta, o 404. */
export function rubroOfRoute(event: H3Event): NegocioRubro {
  const rubro = negocioRubro(getRouterParam(event, 'rubro'))
  if (!rubro) throw createError({ statusCode: 404, statusMessage: 'Rubro desconocido' })
  return rubro
}
/** Lo que pide una lista o un mapa: el rubro de la ruta, la zona (`?zona=`) y los filtros. */
export function negociosRequest(event: H3Event): {
  rubro: NegocioRubro
  zone: NegocioZone | null
  query: NegociosQuery
} {
  const rubro = rubroOfRoute(event)
  const raw = getQuery(event)
  const zone = negocioZone(raw.zona)
  if (raw.zona && !zone) throw createError({ statusCode: 404, statusMessage: 'Zona desconocida' })
  return { rubro, zone, query: negociosNormalizeQuery(rubro, zone, raw) }
}

/** Con datos, la respuesta vive media hora en Cloudflare; sin ellos no se guarda. */
export const negociosCacheControl = (found: boolean): string =>
  found ? 'public, max-age=900, s-maxage=1800, stale-while-revalidate=86400' : 'no-store'
