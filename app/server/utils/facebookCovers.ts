// La portada de los avisos de Facebook Marketplace en una lista: la copia de 960 px que el job
// `currency-fb-photos` guardó en fotos.cambio-uruguay.com (docs/app/FB_FOTOS.md), en vez del recorte
// de 261 × 261 de la tarjeta de búsqueda. Desde el 22/12/2026 la foto ocupa el ancho del teléfono y
// ese recorte se veía borroso; además la URL de Facebook vence a los ~4 días y la copia no.
//
// Una lectura por página de resultados, por el índice único `id`, sólo con los ids de esa página. Un
// aviso sin copia todavía, o una lectura que falla, deja la foto que ya traía.
import mongoose from 'mongoose'
import { facebookItemIdOfMark, facebookPhotoUrl } from '../../utils/facebookItem'

const MAX_TIME_MS = 1_500

type Row = object

const text = (row: Row, field: string): string | null => {
  const value = (row as Record<string, unknown>)[field]
  return typeof value === 'string' ? value : null
}

const itemId = (row: Row, field: string): string | null => {
  const value = text(row, field)
  return value ? facebookItemIdOfMark({ key: value, href: value }) : null
}

/**
 * Las mismas filas con la copia propia en `photo` donde la hay. `link` es el campo con el enlace al
 * aviso original, que es de donde sale el id; vale también la clave del aviso (`fb-<id>`), para las
 * filas que no llevan enlace.
 */
export async function withFacebookCovers<T extends Row>(
  rows: T[],
  fields: { link: keyof T & string; photo: keyof T & string }
): Promise<T[]> {
  const ids = new Set<string>()
  for (const row of rows) {
    const id = itemId(row, fields.link)
    if (id) ids.add(id)
  }
  if (!ids.size) return rows
  // `maxTimeMS` no cuenta la espera de una conexión libre: el tope de acá sí, porque la foto es
  // opcional y ninguna ficha espera por ella.
  let timer: ReturnType<typeof setTimeout> | undefined
  const none = new Map<string, string>()
  const covers = await Promise.race([
    facebookCovers([...ids]).catch(() => none),
    new Promise<Map<string, string>>(resolve => {
      timer = setTimeout(() => resolve(none), MAX_TIME_MS)
    }),
  ]).finally(() => clearTimeout(timer))
  if (!covers.size) return rows
  return rows.map(row => {
    const cover = covers.get(itemId(row, fields.link) ?? '')
    return cover ? { ...row, [fields.photo]: cover } : row
  })
}

/** id del aviso → URL de su primera foto copiada. */
async function facebookCovers(ids: string[]): Promise<Map<string, string>> {
  const collection = mongoose.connection.db?.collection('fbitemphotos')
  const covers = new Map<string, string>()
  if (!collection) return covers
  const docs = await collection
    .find(
      // De un aviso retirado el sitio no muestra la foto (utils/closedRemoved.ts).
      { id: { $in: ids }, state: { $ne: 'removed' } },
      { projection: { _id: 0, id: 1, photos: { $slice: 1 } }, maxTimeMS: MAX_TIME_MS }
    )
    .toArray()
  for (const doc of docs) {
    const url = facebookPhotoUrl(doc.photos?.[0]?.name)
    if (url) covers.set(String(doc.id), url)
  }
  return covers
}
