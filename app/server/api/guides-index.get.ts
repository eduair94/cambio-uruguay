// Lo que lista el índice de guías (/guias): una fila liviana por guía (título, bajada, fecha y
// tema), los temas del filtro y el orden «más leídas».
//
// POR QUÉ UNA RUTA y no importar el catálogo en la página: `utils/guides.ts` son 1,6 MB de fuente
// con el cuerpo de cada guía, y el índice sólo muestra el título y la bajada. Hasta el 2026-12-03
// la página lo importaba entero en el navegador para dibujar 166 tarjetas.
//
// El orden «más leídas» sale del documento PÚBLICO `sitetoppages` (job `currency-site-analytics`),
// proyectando sólo `asOf` y `guideOrder`: ninguna cifra por página llega al índice. Un dato
// ausente, mal formado o de más de tres días vuelve como "no hay orden" (`utils/guideIndex.ts`)
// y la página ordena por fecha.
//
// LA BASE NO PUEDE FRENAR ESTA PÁGINA. Hasta este cambio /guias no leía Mongo, y el render la
// llama en cada pedido: la lectura se guarda diez minutos por proceso, espera a lo sumo un segundo
// y medio, y si falla se reintenta al minuto. Sin orden el índice funciona igual, por fecha.
//
// Cacheada una hora: el catálogo cambia con un deploy y el orden, una vez por día.
import { SiteTopPagesModel } from '../models/SiteTopPages'
import { connectDb } from '../utils/db'
import { guideHubs } from '../../utils/guideHubs'
import { guides } from '../../utils/guides'
import {
  NO_READ_ORDER,
  guideIndexRows,
  guideReadOrder,
  guideThemes,
  type GuideIndexData,
  type GuideReadOrder,
} from '../../utils/guideIndex'

const READ_ORDER_TTL_MS = 10 * 60_000
const READ_ORDER_RETRY_MS = 60_000
const READ_ORDER_TIMEOUT_MS = 1500

// Una vez por proceso: el catálogo es estático.
const rows = guideIndexRows(guides, guideHubs)
const themes = guideThemes(guideHubs)
const known = new Set(rows.map(row => row.slug))

let cached: { until: number; value: GuideReadOrder } | null = null

async function loadReadOrder(): Promise<GuideReadOrder> {
  await connectDb()
  const doc = await SiteTopPagesModel.findOne({ key: 'site' })
    .select({ _id: 0, asOf: 1, guideOrder: 1 })
    .lean()
  return guideReadOrder(doc, Date.now())
}

async function readOrder(): Promise<GuideReadOrder> {
  const now = Date.now()
  if (cached && cached.until > now) return cached.value
  let timer: ReturnType<typeof setTimeout> | undefined
  let value = NO_READ_ORDER
  let until = now + READ_ORDER_RETRY_MS
  try {
    const load = loadReadOrder()
    // Si pierde la carrera y falla después, que no quede como rechazo sin atender.
    load.catch(() => {})
    value = await Promise.race([
      load,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('read order timeout')), READ_ORDER_TIMEOUT_MS)
      }),
    ])
    until = now + READ_ORDER_TTL_MS
  } catch {
    // Sin base (o lenta) el índice sigue funcionando, ordenado por fecha; un 500 sólo lo rompería.
  } finally {
    clearTimeout(timer)
  }
  cached = { until, value }
  return value
}

export default defineEventHandler(async (event): Promise<GuideIndexData> => {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400'
  )

  const read = await readOrder()
  // Una URL rota con visitas (`/guias/zzz`) entra en el orden del job y no es una guía.
  const order = read.order.filter(slug => known.has(slug))
  return { rows, themes, order, asOf: order.length ? read.asOf : null }
})
