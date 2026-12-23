import type { H3Event } from 'h3'
import type { CallDoc, CallMetaDoc } from '../../utils/publicCalls'
import { PublicCallModel } from '../models/PublicCall'
import { PublicCallMetaModel } from '../models/PublicCallMeta'
import { connectDb } from './db'

const META_KEY = 'uy'
const QUERY_MS = 5_000

interface CallsPreview {
  meta: CallMetaDoc
  calls: CallDoc[]
}

/**
 * En dev, el JSON de `sync_llamados.ts --dry-run --ai --json=<archivo>`: el .env local apunta a la base
 * de producción y no hace falta conectarse para ver la página. El build lo saca entero.
 */
async function readPreview(): Promise<CallsPreview | null> {
  if (!import.meta.dev || !process.env.LLAMADOS_PREVIEW_FILE) return null
  const { readFile } = await import('node:fs/promises')
  return JSON.parse(await readFile(process.env.LLAMADOS_PREVIEW_FILE, 'utf8'))
}

/** Los llamados que no cerraron (cerca de cien) y la meta de la última lectura. La lista no lleva los
 * textos largos: viajan en el detalle de cada uno. */
export async function loadCalls(
  today: string
): Promise<{ meta: CallMetaDoc | null; calls: CallDoc[] }> {
  const preview = await readPreview()
  if (preview) return preview
  await connectDb()
  const [meta, calls] = await Promise.all([
    PublicCallMetaModel.findOne({ key: META_KEY })
      .select({ _id: 0, checkedAt: 1, calls: 1, teaching: 1 })
      .maxTimeMS(QUERY_MS)
      .lean<CallMetaDoc>(),
    PublicCallModel.find({ listed: true, closesOn: { $gte: today } })
      .select({ _id: 0, tasks: 0, requirements: 0, applyText: 0, contract: 0, stages: 0 })
      .maxTimeMS(QUERY_MS)
      .lean<CallDoc[]>(),
  ])
  return { meta, calls }
}

export async function loadCall(callId: string): Promise<CallDoc | null> {
  const preview = await readPreview()
  if (preview) return preview.calls.find(call => call.callId === callId) ?? null
  await connectDb()
  return PublicCallModel.findOne({ callId }).maxTimeMS(QUERY_MS).lean<CallDoc>()
}

/** El job corre dos veces por día y los días que faltan cambian a medianoche: media hora alcanza. */
export function cacheCalls(event: H3Event): void {
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=600, s-maxage=1800, stale-while-revalidate=3600'
  )
}
