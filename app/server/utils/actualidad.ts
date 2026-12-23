// Reading and publishing the articles of /actualidad (collection `actualidadnotas`).
// The rules of what an article is live in utils/actualidad.ts. Guide: docs/app/ACTUALIDAD.md.
import type { Nota, NotaInput, NotaSummary, NotaTopic, NotaUpdate } from '../../utils/actualidad'
import { MAX_NEW_NOTAS_PER_DAY, parseNota } from '../../utils/actualidad'
import { ActualidadNotaModel, type ActualidadNotaDoc } from '../models/ActualidadNota'
import { connectDb } from './db'
import { derivedTokenMatches } from './derivedToken'

/** The token that publishes, derived from the admin token: it can do this and nothing else. */
export const ACTUALIDAD_TOKEN_LABEL = 'cambio-uruguay/actualidad-publish/v1'
export const ACTUALIDAD_TOKEN_HEADER = 'x-actualidad-token'

export const actualidadTokenMatches = (adminToken: string, sent: unknown): boolean =>
  derivedTokenMatches(adminToken, ACTUALIDAD_TOKEN_LABEL, sent)

const HISTORY_KEPT = 10
const PUBLIC_FIELDS = {
  _id: 0,
  slug: 1,
  nota: 1,
  publishedAt: 1,
  updatedAt: 1,
  updates: 1,
} as const

type PublicDoc = Pick<ActualidadNotaDoc, 'slug' | 'nota' | 'publishedAt' | 'updatedAt' | 'updates'>

export function toNota(doc: PublicDoc): Nota {
  return {
    ...doc.nota,
    publishedAt: new Date(doc.publishedAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
    updates: (doc.updates ?? []).map(({ at, text }) => ({ at, text })),
  }
}

export function toSummary(nota: Nota): NotaSummary {
  const { slug, topic, title, h1, description, publishedAt, updatedAt, sources } = nota
  return {
    slug,
    topic,
    title,
    h1,
    description,
    publishedAt,
    updatedAt,
    developing: nota.developing === true,
    sources,
  }
}

/** The published articles, newest first. Throws when the database does not answer. */
export async function loadNotas(query: { limit: number; topic?: NotaTopic }): Promise<Nota[]> {
  await connectDb()
  const docs = await ActualidadNotaModel.find(
    { status: 'published', ...(query.topic ? { topic: query.topic } : {}) },
    PUBLIC_FIELDS
  )
    .sort({ publishedAt: -1 })
    .limit(query.limit)
    .maxTimeMS(5_000)
    .lean<PublicDoc[]>()
  return docs.map(toNota)
}

/** One article, or why there is none: a withdrawn one is gone (410), not lost (404). */
export async function loadNota(slug: string): Promise<Nota | 'withdrawn' | null> {
  await connectDb()
  const doc = await ActualidadNotaModel.findOne({ slug }, { ...PUBLIC_FIELDS, status: 1 })
    .maxTimeMS(5_000)
    .lean<PublicDoc & Pick<ActualidadNotaDoc, 'status'>>()
  if (!doc) return null
  return doc.status === 'published' ? toNota(doc) : 'withdrawn'
}

/** Midnight in Montevideo (UTC−3 all year). */
export function montevideoDayStart(now: Date): Date {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(now)
  return new Date(`${day}T03:00:00.000Z`)
}

export interface PublishRequest {
  nota: unknown
  dryRun: boolean
  /** What changed, in one sentence: the line readers see in «Qué cambió en esta nota». */
  update?: string
}

export type PublishResult =
  | { ok: true; action: 'created' | 'updated' | 'unchanged' | 'checked'; slug: string }
  | { ok: false; issues: string[] }

const MAX_UPDATE = 300

/** Validates and stores an article. A new one counts against the day's cap; a correction does not. */
export async function publishNota(request: PublishRequest, now: Date): Promise<PublishResult> {
  const { nota, issues } = parseNota(request.nota, now)
  const note = request.update?.trim() ?? ''
  if (note.length > MAX_UPDATE) issues.push(`update: mide ${note.length} (máximo ${MAX_UPDATE})`)
  if (/<[a-z/!]/i.test(note)) issues.push('update: trae HTML')
  if (issues.length) return { ok: false, issues }

  await connectDb()
  const stored = await ActualidadNotaModel.findOne({ slug: nota.slug }).lean<ActualidadNotaDoc>()
  if (!stored) {
    const today = await ActualidadNotaModel.countDocuments({
      publishedAt: { $gte: montevideoDayStart(now) },
    })
    if (today >= MAX_NEW_NOTAS_PER_DAY)
      return { ok: false, issues: [`ya salieron ${today} notas hoy: el tope es por día`] }
  }
  const same = stored?.status === 'published' && sameNota(stored.nota, nota)
  if (request.dryRun) return { ok: true, action: 'checked', slug: nota.slug }
  if (same) return { ok: true, action: 'unchanged', slug: nota.slug }

  if (!stored) {
    await ActualidadNotaModel.create({
      slug: nota.slug,
      status: 'published',
      topic: nota.topic,
      nota,
      publishedAt: now,
      updatedAt: now,
      updates: [],
      history: [],
    })
    return { ok: true, action: 'created', slug: nota.slug }
  }

  const update: NotaUpdate | null = note ? { at: now.toISOString(), text: note } : null
  await ActualidadNotaModel.updateOne(
    { slug: nota.slug },
    {
      $set: { status: 'published', topic: nota.topic, nota, updatedAt: now },
      $unset: { withdrawnReason: 1 },
      $push: {
        history: {
          $each: [{ at: stored.updatedAt, nota: stored.nota }],
          $position: 0,
          $slice: HISTORY_KEPT,
        },
        ...(update ? { updates: update } : {}),
      },
    }
  )
  return { ok: true, action: 'updated', slug: nota.slug }
}

/** Mongo keeps the order of the fields it was given, and so does `parseNota`. */
const sameNota = (a: NotaInput, b: NotaInput): boolean => JSON.stringify(a) === JSON.stringify(b)

/** Takes an article off the site. The document stays, so publishing it again brings it back. */
export async function withdrawNota(slug: string, reason: string, now: Date): Promise<boolean> {
  await connectDb()
  const result = await ActualidadNotaModel.updateOne(
    { slug, status: 'published' },
    { $set: { status: 'withdrawn', withdrawnReason: reason.slice(0, 500), updatedAt: now } }
  )
  return result.matchedCount === 1
}
