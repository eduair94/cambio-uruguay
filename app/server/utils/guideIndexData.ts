// Lo que comparten las dos rutas que listan guías: `/api/guides-index` (el índice /guias) y
// `/api/guides-most-read` (el bloque al pie de cada guía).
//
// Las filas se arman una vez por proceso (el catálogo es estático) y el orden «más leídas» se lee
// del documento PÚBLICO `sitetoppages`, proyectando sólo `asOf` y `guideOrder`: ninguna cifra por
// página sale de acá.
//
// LA BASE NO PUEDE FRENAR ESTAS PÁGINAS. El render las llama en cada pedido: la lectura se guarda
// diez minutos por proceso, espera a lo sumo un segundo y medio, y si falla se reintenta al
// minuto. Sin orden el índice ordena por fecha y el bloque del pie no se dibuja.
import { SiteTopPagesModel } from '../models/SiteTopPages'
import { connectDb } from './db'
import { guideHubs } from '../../utils/guideHubs'
import { guides } from '../../utils/guides'
import {
  NO_READ_ORDER,
  guideIndexRows,
  guideReadOrder,
  guideThemes,
  type GuideReadOrder,
} from '../../utils/guideIndex'

const READ_ORDER_TTL_MS = 10 * 60_000
const READ_ORDER_RETRY_MS = 60_000
const READ_ORDER_TIMEOUT_MS = 1500

export const guideIndexAllRows = guideIndexRows(guides, guideHubs)
export const guideIndexThemes = guideThemes(guideHubs)
const known = new Set(guideIndexAllRows.map(row => row.slug))

let cached: { until: number; value: GuideReadOrder } | null = null

async function loadReadOrder(): Promise<GuideReadOrder> {
  await connectDb()
  const doc = await SiteTopPagesModel.findOne({ key: 'site' })
    .select({ _id: 0, asOf: 1, guideOrder: 1 })
    .lean()
  const read = guideReadOrder(doc, Date.now())
  // Una URL rota con visitas (`/guias/zzz`) entra en el orden del job y no es una guía.
  const order = read.order.filter(slug => known.has(slug))
  return order.length ? { asOf: read.asOf, order } : NO_READ_ORDER
}

/** El orden «más leídas», ya limitado a guías del catálogo. Nunca falla: sin dato, lista vacía. */
export async function readGuideOrder(): Promise<GuideReadOrder> {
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
    // Sin base (o lenta) todo sigue funcionando; un 500 sólo rompería la página.
  } finally {
    clearTimeout(timer)
  }
  cached = { until, value }
  return value
}
