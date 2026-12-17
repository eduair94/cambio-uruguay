// Los locales del SIPC y las fotos de sus artículos, del lado del sitio.
//
// Prefijo `precios` en todo: `app/utils/` es un namespace plano de auto-imports.
// Módulo puro, compartido por el hub, la ficha de artículo, la página de cada
// local, el sitemap y sus tests.

import { preciosSlug } from './preciosCatalog'
import { preciosDecimal, preciosStoreLabel } from './preciosSummary'

// ---------------------------------------------------------------------------
// Fotos de los artículos
// ---------------------------------------------------------------------------

/**
 * Dónde publica el SIPC la foto de cada artículo. No está documentado: sale del
 * `getImage` de su propia app web (`/preciosgub/`, la de los celulares), que
 * arma `https://www.precios.uy/fotos/chicas/<imagen>` con el campo `imagen` de
 * `obtenerArticulos`. Medido el 2026-12-17: 210 de los 212 nombres del catálogo
 * existen ahí, a ~400 px. Las fotos de los LOCALES están en `/fotos/estab/`.
 */
export const PRECIOS_PHOTO_ORIGIN = 'https://www.precios.uy/fotos/chicas/'

/** Dónde las sirve el sitio: fuera de `/api/` para que el `image` del marcado sea rastreable. */
export const PRECIOS_PHOTO_ROUTE = '/precios-foto/'

/** El lado de las fotos del origen, para reservar el lugar antes de que carguen. */
export const PRECIOS_PHOTO_SIZE = 400

/**
 * El nombre de archivo, sólo si tiene la forma de los del SIPC ("511.jpg",
 * "1652875652060.JPG"). Es lo único que llega a la URL del origen: un nombre con
 * barras o puntos de más no se pide.
 */
export function preciosPhotoFile(image: unknown): string | null {
  if (typeof image !== 'string') return null
  const file = image.trim()
  return /^[\w-]{1,64}\.(?:jpe?g|png|gif|webp)$/i.test(file) ? file : null
}

/** La foto servida por el sitio, o null si el artículo no trae una con forma válida. */
export function preciosPhotoSrc(image: unknown): string | null {
  const file = preciosPhotoFile(image)
  return file ? `${PRECIOS_PHOTO_ROUTE}${file}` : null
}

/** La misma, absoluta, para el marcado y las tarjetas sociales. */
export function preciosPhotoUrl(image: unknown): string | null {
  const src = preciosPhotoSrc(image)
  return src ? `https://cambio-uruguay.com${src}` : null
}

const MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
}

/** El tipo que corresponde a la extensión del archivo. */
export function preciosPhotoMime(file: string): string {
  const extension = file.split('.').pop()?.toLowerCase() ?? ''
  return MIME[extension] ?? 'application/octet-stream'
}

// ---------------------------------------------------------------------------
// Locales
// ---------------------------------------------------------------------------

export interface PreciosStoreRef {
  id?: number
  storeId?: number
  name?: string
  storeName?: string
  department?: string
}

const storeIdOf = (store: PreciosStoreRef): number | null => {
  const id = Number(store?.id ?? store?.storeId)
  return Number.isInteger(id) && id > 0 ? id : null
}

/**
 * El slug estable de un local: cadena + sucursal + id ("devoto-express-18-de-julio-iv-412").
 * Cuando la sucursal repite la cadena ("La Pañalera- Suc. La Pañalera") va el departamento, que
 * es lo que alguien busca ("la pañalera colonia"). Lo que identifica es el id del final: si el
 * origen cambia el nombre, la URL vieja redirige a la nueva.
 */
export function preciosStoreSlug(store: PreciosStoreRef): string {
  const id = storeIdOf(store)
  if (!id) return ''
  const name = String(store.name ?? store.storeName ?? '')
  const label = preciosStoreLabel(name)
  const hasBranch = label.includes('(') || label.includes(',')
  const words = hasBranch || !store.department ? label : `${label} ${store.department}`
  const text = preciosSlug(words).slice(0, 80).replace(/-+$/, '')
  return text ? `${text}-${id}` : String(id)
}

/** El id del final del slug, o null. */
export function preciosStoreIdFromSlug(slug: unknown): number | null {
  const match = typeof slug === 'string' ? /(?:^|-)(\d{1,6})$/.exec(slug.trim()) : null
  const id = match ? Number(match[1]) : NaN
  return Number.isInteger(id) && id > 0 ? id : null
}

/** La ruta de la página del local, o '' si no hay id. */
export function preciosStorePath(store: PreciosStoreRef): string {
  const slug = preciosStoreSlug(store)
  return slug ? `/supermercado/${slug}` : ''
}

/**
 * Un enlace a Google Maps: por coordenada cuando el catálogo la trae (el SIPC la
 * da para casi todos), si no por nombre y dirección. Es un enlace de búsqueda
 * (`api=1`), sin clave ni mapa embebido.
 */
export function preciosMapsUrl(store: {
  lat?: number | null
  lon?: number | null
  name?: string
  address?: string
  department?: string
}): string {
  const lat = Number(store?.lat)
  const lon = Number(store?.lon)
  const query =
    Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0 && lon !== 0
      ? `${lat},${lon}`
      : [store?.name, store?.address, store?.department, 'Uruguay'].filter(Boolean).join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`
}

/** Farmacia o supermercado: decide el tipo del marcado y una palabra del texto. */
export function preciosStoreKind(store: { name?: string; chain?: string }): 'farmacia' | 'super' {
  return /farma/i.test(`${store?.chain ?? ''} ${store?.name ?? ''}`) ? 'farmacia' : 'super'
}

/**
 * El nivel de precios en pocas palabras, para tablas y tarjetas: 0.914 → '8,6 % más barato'.
 * Se publica el cociente y no un total completado: escalarlo a la canasta entera daría una cifra
 * comparable pero inventaría el precio de lo que el local no vende.
 */
export function preciosLevelLabel(ratio?: number | null): string {
  if (ratio === undefined || ratio === null || !Number.isFinite(ratio)) return '—'
  const pct = (ratio - 1) * 100
  if (Math.abs(pct) < 1) return 'como la mediana'
  return pct < 0
    ? `${preciosDecimal(Math.abs(pct))} % más barato`
    : `${preciosDecimal(pct)} % más caro`
}

/** Un precio contra la mediana del país: −0.12 → '12 % menos', con el mismo ±1 % de "en la mediana". */
export function preciosVsMedianLabel(vs?: number | null): string {
  if (vs === undefined || vs === null || !Number.isFinite(vs)) return '—'
  const pct = vs * 100
  if (Math.abs(pct) <= 1) return 'en la mediana'
  return `${Math.round(Math.abs(pct))} % ${pct < 0 ? 'menos' : 'más'}`
}

/** Tono del chip de nivel: verde abajo, ámbar arriba, neutro en la mediana. */
export function preciosLevelTone(ratio?: number | null): 'success' | 'warning' | undefined {
  if (ratio === undefined || ratio === null || !Number.isFinite(ratio)) return undefined
  if (ratio < 0.99) return 'success'
  if (ratio > 1.01) return 'warning'
  return undefined
}
