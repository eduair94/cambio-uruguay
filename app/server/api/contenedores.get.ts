import { ContenedorListingModel } from '../models/ContenedorListing'
import { ContenedorMetaModel } from '../models/ContenedorMeta'
import { connectDb } from '../utils/db'
import { withFacebookCovers } from '../utils/facebookCovers'
import {
  CONTENEDOR_FRESH_DAYS_FALLBACK,
  CONTENEDOR_MAX_ROWS,
  CONTENEDOR_META_ID,
  CONTENEDOR_PROJECTION,
  contenedorEmpty,
  contenedorFresh,
  contenedorList,
  contenedorNormalize,
  contenedorScopeOf,
  type ContenedorListing,
  type ContenedorMetaDoc,
  type ContenedorResponse,
} from '../../utils/contenedores'

/**
 * El listado de `/casas-contenedor-uruguay` (`?ambito=casas`) y de `/contenedores-uruguay`: un AVISO
 * por fila, con filtros y paginado. Las mismas reglas que `/api/solar/equipos`:
 *
 * 1. La ventana de frescura sale de la corrida (`meta.freshDays`).
 * 2. Un fallo de base es la forma vacía con `status: 'unavailable'` y `no-store`, así un parpadeo de
 *    Mongo no queda cacheado diez minutos.
 * 3. Sin documento de corrida, `status: 'preparing'`: el relevamiento está arrancando.
 *
 * Lee todas las filas vigentes (unos cientos) y filtra en memoria con `contenedorList`.
 */
export default defineEventHandler(async (event): Promise<ContenedorResponse> => {
  const raw = getQuery(event) as Record<string, unknown>
  const query = contenedorNormalize(raw)
  try {
    await connectDb()
    const meta = (await ContenedorMetaModel.findOne({ key: CONTENEDOR_META_ID })
      .select({ _id: 0, createdAt: 0, updatedAt: 0, __v: 0 })
      .maxTimeMS(5_000)
      .lean()) as unknown as ContenedorMetaDoc | null
    const today = new Date().toISOString().slice(0, 10)
    const rows = (await ContenedorListingModel.find(
      contenedorFresh(today, meta?.freshDays || CONTENEDOR_FRESH_DAYS_FALLBACK)
    )
      .select(CONTENEDOR_PROJECTION)
      .limit(CONTENEDOR_MAX_ROWS)
      .maxTimeMS(10_000)
      .lean()) as unknown as ContenedorListing[]
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    const list = contenedorList(rows, meta, query, contenedorScopeOf(raw.ambito))
    // La foto de Facebook vence a los días: va la copia propia, si el job ya la hizo.
    return { ...list, items: await withFacebookCovers(list.items, { link: 'url', photo: 'image' }) }
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return contenedorEmpty(query, 'unavailable')
  }
})
