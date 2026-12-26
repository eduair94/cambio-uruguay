// El directorio de residenciales, leído de la base una vez cada unos minutos por proceso: cambia una vez
// por semana y lo piden la lista, el mapa, cada ficha y el sitemap.
//
// En dev, `RESIDENCIALES_PREVIEW_FILE` apunta a un JSON `{ document, sites }` con lo que armó el job, para
// mirar las páginas sin base.
import { readFile } from 'node:fs/promises'
import {
  type ResidencialEntry,
  type ResidencialesDocument,
  type ResidencialFicha,
  residencialEntry,
} from '../../utils/residenciales'
import { ResidencialesSnapshotModel } from '../models/ResidencialesSnapshot'
import { ResidencialProfileModel } from '../models/ResidencialProfile'
import { connectDb } from './db'

const MEMO_MS = 5 * 60_000
let memo: { document: ResidencialesDocument; at: number } | null = null

interface Preview {
  document: ResidencialesDocument
  /** Lo leído del sitio web de cada uno, por `id`. */
  sites: Record<string, ResidencialFicha['site']>
}
const readPreview = async (): Promise<Preview | null> =>
  import.meta.dev && process.env.RESIDENCIALES_PREVIEW_FILE
    ? (JSON.parse(await readFile(process.env.RESIDENCIALES_PREVIEW_FILE, 'utf8')) as Preview)
    : null

/** null si el job todavía no corrió o si la base no contesta y no hay una lectura anterior. */
export async function readResidenciales(): Promise<ResidencialesDocument | null> {
  if (memo && Date.now() - memo.at < MEMO_MS) return memo.document
  try {
    const document = (await readPreview())?.document ?? (await readSnapshot())
    if (!document) return null
    memo = {
      document: { ...document, entries: document.entries.map(residencialEntry) },
      at: Date.now(),
    }
  } catch (error) {
    console.warn('[residenciales] no se pudo leer el directorio', error)
  }
  return memo?.document ?? null
}

async function readSnapshot(): Promise<ResidencialesDocument | null> {
  await connectDb()
  return ResidencialesSnapshotModel.findOne({ key: 'uy' })
    .select({ _id: 0, readAt: 1, editions: 1, entries: 1 })
    .lean<ResidencialesDocument>()
}

/** Lo leído de su sitio web, con las frases. Es un agregado: si no se puede leer, la ficha sale sin él. */
export async function readResidencialSite(
  entry: ResidencialEntry
): Promise<ResidencialFicha['site']> {
  if (!entry.website) return null
  const preview = await readPreview()
  if (preview) return preview.sites[entry.id] ?? null
  const profile = await ResidencialProfileModel.findOne({ homeId: entry.id })
    .select({ _id: 0, 'site.url': 1, 'site.readAt': 1, 'site.services': 1 })
    .lean()
    .catch(error => {
      console.warn(`[residenciales] no se pudo leer el sitio de ${entry.slug}`, error)
      return null
    })
  const site = profile?.site
  return site?.url === entry.website ? { readAt: site.readAt, services: site.services } : null
}

/** Con datos, la respuesta vive media hora en Cloudflare; sin ellos no se guarda. */
export const residencialesCacheControl = (found: boolean): string =>
  found ? 'public, max-age=900, s-maxage=1800, stale-while-revalidate=86400' : 'no-store'
