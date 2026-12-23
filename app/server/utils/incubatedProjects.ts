import type { H3Event } from 'h3'
import type { IdeaDoc, IdeaMetaDoc } from '../../utils/ideaEvaluation'
import { ideaPage, isIdeaIndexable, type IdeaPage } from '../../utils/ideaPage'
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
      .select({ _id: 0, slug: 0, dossier: 0, record: 0, createdAt: 0, updatedAt: 0 })
      .maxTimeMS(QUERY_MS)
      .lean<IdeaDoc[]>(),
  ])
  return { meta, projects }
}

/** Un proyecto y los demás de su rubro; `null` si no existe o no se publica. */
export async function loadIdeaPage(slug: string): Promise<IdeaPage | null> {
  const preview = await readPreview()
  if (preview) {
    const doc = preview.projects.find(project => project.pageSlug === slug)
    return doc ? ideaPage(doc, preview.projects.filter(isInSectorOf(doc))) : null
  }
  await connectDb()
  const doc = await IncubatedProjectModel.findOne({ pageSlug: slug })
    .maxTimeMS(QUERY_MS)
    .lean<IdeaDoc>()
  if (!doc?.evaluation) return null
  const sameSector = await IncubatedProjectModel.find({
    listed: true,
    'evaluation.sector': doc.evaluation.sector,
  })
    .select({ _id: 0, dossier: 0, record: 0 })
    .maxTimeMS(QUERY_MS)
    .lean<IdeaDoc[]>()
  return ideaPage(doc, sameSector)
}

const isInSectorOf = (doc: IdeaDoc) => (other: IdeaDoc) =>
  other.evaluation?.sector === doc.evaluation?.sector

/** Las páginas que van al sitemap: las que dicen más que la ficha oficial. */
export async function loadIndexableIdeas(): Promise<{ slug: string; researchedAt: string }[]> {
  await connectDb()
  const docs = await IncubatedProjectModel.find({
    listed: true,
    'evaluation.outOfScope': false,
    dossier: { $ne: null },
  })
    .select({ _id: 0, pageSlug: 1, dossier: 1 })
    .maxTimeMS(QUERY_MS)
    .lean<Pick<IdeaDoc, 'pageSlug' | 'dossier'>[]>()
  return docs
    .filter(isIdeaIndexable)
    .map(({ pageSlug, dossier }) => ({ slug: pageSlug, researchedAt: dossier!.researchedAt }))
}

/** El job corre una vez por semana: media hora en el navegador y una hora en el borde alcanzan. */
export function cacheIdeas(event: H3Event): void {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400'
  )
}
