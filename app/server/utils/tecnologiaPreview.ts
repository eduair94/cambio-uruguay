import type { TecnologiaMetaDoc, TecnologiaPublicListing } from '../../utils/tecnologia'

/** What `sync_tecnologia.ts --dry-run --json=<file>` writes. */
export interface TecnologiaPreviewFile {
  meta: TecnologiaMetaDoc | null
  items: TecnologiaPublicListing[]
}

/**
 * The dev preview of `/api/tecnologia`: the job's dry run instead of Mongo. Only under
 * `import.meta.dev`, so the production build drops the branch. Null when the variable is not set.
 */
export async function readTecnologiaPreview(): Promise<TecnologiaPreviewFile | null> {
  if (!import.meta.dev || !process.env.TECNOLOGIA_PREVIEW_FILE) return null
  const { readFile } = await import('node:fs/promises')
  const file = JSON.parse(
    await readFile(process.env.TECNOLOGIA_PREVIEW_FILE, 'utf8')
  ) as Partial<TecnologiaPreviewFile>
  // A dry run never inserts, and `firstSeen` is written by the insert.
  const items = (file.items ?? []).map(item => ({
    ...item,
    firstSeen: item.firstSeen ?? item.lastSeen,
  }))
  return { meta: file.meta ? { ...file.meta, key: 'preview' } : null, items }
}
