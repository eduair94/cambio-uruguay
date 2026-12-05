import type { CortacespedMetaDoc, CortacespedPublicListing } from '../../utils/cortacesped'

/** Lo que escribe `sync_cortacesped.ts --dry-run --json=<archivo>`. */
export interface CortacespedPreviewFile {
  meta: CortacespedMetaDoc | null
  items: CortacespedPublicListing[]
}

/**
 * La vista previa de dev de `/api/cortacesped`: el JSON del dry-run del job en vez de Mongo, porque
 * el `.env` local apunta a la base de PRODUCCIÓN. Sólo con `import.meta.dev`: el build de producción
 * saca la rama entera. Null si la variable no está puesta; un archivo roto tira.
 */
export async function readCortacespedPreview(): Promise<CortacespedPreviewFile | null> {
  if (!import.meta.dev || !process.env.CORTACESPED_PREVIEW_FILE) return null
  const { readFile } = await import('node:fs/promises')
  const file = JSON.parse(
    await readFile(process.env.CORTACESPED_PREVIEW_FILE, 'utf8')
  ) as Partial<CortacespedPreviewFile>
  return {
    meta: file?.meta ? { key: 'preview', ...file.meta } : null,
    items: Array.isArray(file?.items) ? file.items : [],
  }
}

/** El «hoy» de la vista previa: el día de la corrida, para que la ventana de frescura no la vacíe. */
export function cortacespedPreviewToday(file: CortacespedPreviewFile): string {
  const at = Date.parse(file.meta?.generatedAt ?? '')
  return new Date(Number.isFinite(at) ? at : Date.now()).toISOString().slice(0, 10)
}
