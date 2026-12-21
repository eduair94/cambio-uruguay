import type { CarPartMetaDoc, CarPartStoredListing } from '../../utils/carPartsDirectory'

export interface CarPartsPreviewFile {
  meta: CarPartMetaDoc | null
  items: CarPartStoredListing[]
}

/**
 * La vista previa de dev de `/api/repuestos`: un JSON con filas del job en vez de Mongo, porque el
 * `.env` local apunta a la base de PRODUCCIÓN. Sólo con `import.meta.dev`: el build de producción
 * saca la rama entera. Null si la variable no está puesta; un archivo roto tira.
 */
export async function readCarPartsPreview(): Promise<CarPartsPreviewFile | null> {
  if (!import.meta.dev || !process.env.REPUESTOS_PREVIEW_FILE) return null
  const { readFile } = await import('node:fs/promises')
  const file = JSON.parse(await readFile(process.env.REPUESTOS_PREVIEW_FILE, 'utf8'))
  return { meta: file?.meta ?? null, items: Array.isArray(file?.items) ? file.items : [] }
}
