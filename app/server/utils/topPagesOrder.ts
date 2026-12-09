// La lectura del documento PÚBLICO `sitetoppages` que comparten las rutas que ordenan por
// visitas: el orden «más leídas» de las guías (`guideIndexData.ts`) y el de las páginas de cada
// tema (`/api/site-pages`). Proyecta sólo los campos de ORDEN: ninguna cifra por página sale de
// acá.
//
// LA BASE NO PUEDE FRENAR ESTAS PÁGINAS. El render las llama en cada pedido: la lectura se guarda
// diez minutos por proceso, espera a lo sumo un segundo y medio, y si falla se reintenta al
// minuto. Sin documento cada página cae a su orden sin visitas (fecha, alfabético).
import { SiteTopPagesModel } from '../models/SiteTopPages'
import { connectDb } from './db'

const TTL_MS = 10 * 60_000
const RETRY_MS = 60_000
const TIMEOUT_MS = 1500

/** Lo que se lee: el orden de guías, el de páginas (y su respaldo, `pages`) y las que suben. */
export type TopPagesOrderDoc = Record<string, unknown> | null

let cached: { until: number; value: TopPagesOrderDoc } | null = null

async function load(): Promise<TopPagesOrderDoc> {
  await connectDb()
  return (await SiteTopPagesModel.findOne({ key: 'site' })
    .select({ _id: 0, asOf: 1, guideOrder: 1, pageOrder: 1, 'pages.path': 1, 'rising.path': 1 })
    .lean()) as TopPagesOrderDoc
}

/** El documento de orden, o `null` sin base. Nunca falla. */
export async function readTopPagesOrder(): Promise<TopPagesOrderDoc> {
  const now = Date.now()
  if (cached && cached.until > now) return cached.value
  let timer: ReturnType<typeof setTimeout> | undefined
  let value: TopPagesOrderDoc = null
  let until = now + RETRY_MS
  try {
    const pending = load()
    // Si pierde la carrera y falla después, que no quede como rechazo sin atender.
    pending.catch(() => {})
    value = await Promise.race([
      pending,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error('top pages order timeout')), TIMEOUT_MS)
      }),
    ])
    until = now + TTL_MS
  } catch {
    // Sin base (o lenta) todo sigue funcionando; un 500 sólo rompería la página.
  } finally {
    clearTimeout(timer)
  }
  cached = { until, value }
  return value
}
