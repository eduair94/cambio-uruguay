import { SolarListingModel } from '../../models/SolarListing'
import { SolarMetaModel } from '../../models/SolarMeta'
import { connectDb } from '../../utils/db'
import {
  SOLAR_EQ_FRESH_DAYS_FALLBACK,
  SOLAR_EQ_MAX_ROWS,
  SOLAR_EQ_META_ID,
  SOLAR_EQ_PROJECTION,
  solarEquipmentEmpty,
  solarEquipmentFresh,
  solarEquipmentList,
  solarEquipmentNormalize,
  type SolarEquipment,
  type SolarEquipmentResponse,
  type SolarMetaDoc,
} from '../../../utils/solarEquipment'

/**
 * El listado de `/paneles-solares-uruguay/equipos`: un AVISO por fila, con filtros y paginado.
 *
 * 1. **La ventana de frescura sale de la corrida** (`meta.freshDays`), no de una constante de acá.
 * 2. **Un fallo de base no es un 404 ni un 500**: la forma vacía con `status: 'unavailable'` y
 *    `cache-control: no-store`, así un parpadeo de Mongo no queda cacheado diez minutos.
 * 3. **Sin documento de corrida, `status: 'preparing'`**: la página dice que el relevamiento está
 *    arrancando, no que no hay equipos.
 *
 * Lee todas las filas vigentes (unos cientos) y filtra en memoria con `solarEquipmentList`.
 */
export default defineEventHandler(async (event): Promise<SolarEquipmentResponse> => {
  const query = solarEquipmentNormalize(getQuery(event) as Record<string, unknown>)
  try {
    await connectDb()
    const meta = (await SolarMetaModel.findOne({ key: SOLAR_EQ_META_ID })
      .select({ _id: 0, createdAt: 0, updatedAt: 0, __v: 0 })
      .maxTimeMS(5_000)
      .lean()) as unknown as SolarMetaDoc | null
    const today = new Date().toISOString().slice(0, 10)
    const rows = (await SolarListingModel.find(
      solarEquipmentFresh(today, meta?.freshDays || SOLAR_EQ_FRESH_DAYS_FALLBACK)
    )
      .select(SOLAR_EQ_PROJECTION)
      .limit(SOLAR_EQ_MAX_ROWS)
      .maxTimeMS(10_000)
      .lean()) as unknown as SolarEquipment[]
    setResponseHeader(
      event,
      'cache-control',
      'public, max-age=600, s-maxage=600, stale-while-revalidate=86400'
    )
    return solarEquipmentList(rows, meta, query)
  } catch {
    setResponseHeader(event, 'cache-control', 'no-store')
    return solarEquipmentEmpty(query, 'unavailable')
  }
})
