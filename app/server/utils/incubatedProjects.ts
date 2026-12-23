import type { H3Event } from 'h3'
import type { IdeaDoc, IdeaMetaDoc } from '../../utils/ideaEvaluation'
import { IncubatedProjectModel } from '../models/IncubatedProject'
import { IncubatedProjectMetaModel } from '../models/IncubatedProjectMeta'
import { connectDb } from './db'

const META_KEY = 'uy'
const QUERY_MS = 5_000

interface IdeasPreview {
  meta: IdeaMetaDoc
  projects: IdeaDoc[]
}

/**
 * En dev, el JSON de `sync_incubadoras.ts --dry-run --json=<archivo>`: el .env local apunta a la base
 * de producción y no hace falta conectarse para ver la página. El build lo saca entero.
 */
async function readPreview(): Promise<IdeasPreview | null> {
  if (!import.meta.dev || !process.env.INCUBADORAS_PREVIEW_FILE) return null
  const { readFile } = await import('node:fs/promises')
  return JSON.parse(await readFile(process.env.INCUBADORAS_PREVIEW_FILE, 'utf8'))
}

/** Los proyectos publicados (poco más de cien documentos chicos) y la meta de la última lectura. */
export async function loadIdeas(): Promise<{ meta: IdeaMetaDoc | null; projects: IdeaDoc[] }> {
  const preview = await readPreview()
  if (preview) return preview
  await connectDb()
  const [meta, projects] = await Promise.all([
    IncubatedProjectMetaModel.findOne({ key: META_KEY })
      .select({ _id: 0, checkedAt: 1, counts: 1 })
      .maxTimeMS(QUERY_MS)
      .lean<IdeaMetaDoc>(),
    IncubatedProjectModel.find({ listed: true })
      .select({ _id: 0, slug: 0, createdAt: 0, updatedAt: 0 })
      .maxTimeMS(QUERY_MS)
      .lean<IdeaDoc[]>(),
  ])
  return { meta, projects }
}

export async function loadIdea(key: string): Promise<IdeaDoc | null> {
  const preview = await readPreview()
  if (preview) return preview.projects.find(project => project.key === key) ?? null
  await connectDb()
  return IncubatedProjectModel.findOne({ key }).maxTimeMS(QUERY_MS).lean<IdeaDoc>()
}

/** El job corre una vez por semana: media hora en el navegador y una hora en el borde alcanzan. */
export function cacheIdeas(event: H3Event): void {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400'
  )
}
