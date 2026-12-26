// Lo que la vista rápida sabe de un aviso de Facebook Marketplace más allá de su tarjeta: todas las
// fotos (copiadas a fotos.cambio-uruguay.com, porque las de Facebook vencen a los ~4 días), lo que
// escribió el vendedor, el estado y la marca. Lo lee el job `currency-fb-photos` de la ficha del
// aviso (docs/app/FB_FOTOS.md); acá sólo se proyecta y se mezcla con lo de la tarjeta.
import type { QuickViewFact } from './directoryQuickView'
import type { ListingMark } from './listingMarks'

/** Donde Cloudflare sirve el bucket de las fotos copiadas. */
export const FB_PHOTOS_BASE = 'https://fotos.cambio-uruguay.com/'

const ITEM_URL =
  /^https:\/\/(?:www\.|m\.|web\.)?facebook\.com\/marketplace\/item\/(\d{6,20})(?:[/?#]|$)/

/** El id del aviso si el enlace es una ficha de Marketplace; null para cualquier otro. */
export function facebookItemIdFromUrl(url: string | null | undefined): string | null {
  return url ? (ITEM_URL.exec(url)?.[1] ?? null) : null
}

export const FB_ITEM_ID = /^\d{6,20}$/

/** Cuántos ids se preguntan de una vez: el tope de una lista de guardados. */
export const FB_ESTADO_MAX = 60

/**
 * Las claves con que los directorios marcan un aviso de Facebook: `fb-<id>` en autos, motos y
 * computadoras, `fb:<id>` en equipar, movilidad y cortadoras.
 */
const MARK_KEY = /^fb[-:](\d{6,20})$/

/**
 * El id de Marketplace de un aviso guardado o null si no es de Facebook (un aviso de Mercado Libre
 * o de una tienda en la misma lista no tiene ficha que consultar). Sale de la clave y, en los
 * catálogos sin ficha propia, del enlace al aviso original.
 */
export function facebookItemIdOfMark(mark: Pick<ListingMark, 'key' | 'href'>): string | null {
  return MARK_KEY.exec(mark.key)?.[1] ?? facebookItemIdFromUrl(mark.href)
}

/** Los ids de Facebook de una lista de marcas, sin repetir y hasta el tope de una consulta. */
export function facebookItemIdsOfMarks(
  marks: readonly Pick<ListingMark, 'key' | 'href'>[]
): string[] {
  const ids = new Set<string>()
  for (const mark of marks) {
    const id = facebookItemIdOfMark(mark)
    if (id) ids.add(id)
  }
  return [...ids].slice(0, FB_ESTADO_MAX)
}

/** Un nombre del bucket tal como lo escribe el job: `fb/<id>/<hash>.<ext>`. */
const PHOTO_NAME = /^fb\/\d{6,20}\/[0-9a-f]{16}\.(?:jpg|png|webp)$/

/** La URL pública de una foto copiada, sólo si el nombre tiene la forma que escribe el job. */
export function facebookPhotoUrl(name: string | null | undefined): string | null {
  return typeof name === 'string' && PHOTO_NAME.test(name) ? FB_PHOTOS_BASE + name : null
}

export interface FacebookItemPhotoView {
  url: string
  width: number | null
  height: number | null
}

/** `removed`: Facebook contesta que la publicación ya no está disponible (borrada o vencida). */
export const UNAVAILABLE_STATES = ['sold', 'reserved', 'paused', 'removed'] as const

/** Por qué un aviso ya no está a la venta (lo mismo que guarda el job en `fbitemphotos.state`). */
export type FacebookItemState = (typeof UNAVAILABLE_STATES)[number]

/**
 * Cómo se nombra cada estado: la etiqueta de los guardados (FacebookStateChip.vue) y el aviso de
 * «Avisarme si se vende» (correo y push) dicen lo mismo, así que viven en un solo lugar.
 */
export const FACEBOOK_STATE_LABELS: Record<
  'es' | 'en' | 'pt',
  Record<FacebookItemState, string>
> = {
  es: {
    sold: 'Se vendió en Facebook',
    reserved: 'Reservado en Facebook',
    paused: 'Pausado en Facebook',
    removed: 'Ya no está en Facebook',
  },
  en: {
    sold: 'Sold on Facebook',
    reserved: 'Reserved on Facebook',
    paused: 'Paused on Facebook',
    removed: 'No longer on Facebook',
  },
  pt: {
    sold: 'Vendido no Facebook',
    reserved: 'Reservado no Facebook',
    paused: 'Pausado no Facebook',
    removed: 'Não está mais no Facebook',
  },
}

/** Lo que /api/facebook/estado dice de un aviso que ya no está a la venta. */
export interface FacebookUnavailable {
  state: FacebookItemState
  /** Desde cuándo lo vimos así; null en un documento anterior a los estados. */
  since: string | null
}

export interface FacebookItemView {
  /** ok: leído; pending: todavía no (o la última lectura falló); gone: vendido, reservado, pausado o retirado. */
  status: 'ok' | 'pending' | 'gone'
  /** Sólo con `status: 'gone'`: cuál de los cuatro. `removed` no lleva fotos ni texto. */
  state: FacebookItemState | null
  photos: FacebookItemPhotoView[]
  description: string | null
  condition: string | null
  brand: string | null
  /**
   * Cuándo se publicó en Marketplace. Sale de la tarjeta de búsqueda, no de la ficha, así que un aviso
   * pendiente o que ya no está también puede tenerla.
   */
  publishedAt: string | null
  readAt: string | null
}

const text = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null
const size = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : null

/**
 * Por qué el documento dice que el aviso ya no está a la venta, o null si sigue. Es la lectura del
 * job (`classes/fbphotos/state.ts`): el estado manda, y un documento anterior a los estados sólo
 * trae `gone`, que nunca distinguió vendido de reservado de pausado. «Pausado» es la lectura que
 * menos afirma, y no vuelve a ser otra hasta que el job lo relea. Lo usan la ficha del aviso y
 * /api/facebook/estado: las dos dicen lo mismo de un mismo documento.
 */
export function facebookUnavailableState(doc: Record<string, unknown>): FacebookItemState | null {
  if (doc.state === 'live') return null
  const known = UNAVAILABLE_STATES.find(state => state === doc.state)
  if (known) return known
  return doc.gone === true ? 'paused' : null
}

/**
 * La respuesta pública de /api/facebook/aviso/<id>, campo por campo: nada más de lo que guarda el
 * job (ids de B2, fallas, pedidos) sale del servidor.
 */
export function publicFacebookItem(
  doc: Record<string, unknown> | null | undefined,
  publishedAt: string | null = null
): FacebookItemView {
  const empty: FacebookItemView = {
    status: 'pending',
    state: null,
    photos: [],
    description: null,
    condition: null,
    brand: null,
    publishedAt,
    readAt: null,
  }
  if (!doc) return empty
  // Un aviso que una tarjeta de búsqueda ya mostró vendido o reservado tiene su estado aunque la
  // ficha todavía no se haya leído: no está pendiente, ya se sabe que no está.
  const state = facebookUnavailableState(doc)
  // Lo vendido, reservado o pausado conserva lo que se leyó de su ficha: la página de lo vendido
  // muestra lo mismo que cuando estaba publicado. Lo que el vendedor borró, no.
  const gone = state && {
    ...empty,
    status: 'gone' as const,
    state,
    readAt: doc.readAt ? String(doc.readAt) : null,
  }
  if (gone && (state === 'removed' || doc.found !== true)) return gone
  if (!doc.readAt || doc.found !== true) return empty
  const photos = (Array.isArray(doc.photos) ? doc.photos : []).flatMap(photo => {
    const name = typeof photo?.name === 'string' ? photo.name : ''
    return PHOTO_NAME.test(name)
      ? [{ url: FB_PHOTOS_BASE + name, width: size(photo.width), height: size(photo.height) }]
      : []
  })
  return {
    status: state ? 'gone' : 'ok',
    state,
    photos,
    description: text(doc.description, 2_000),
    condition: text(doc.conditionLabel, 80),
    brand: text(doc.brand, 80),
    publishedAt,
    readAt: String(doc.readAt),
  }
}

/**
 * Las fotos que muestra la vista rápida: las copiadas si hay al menos tantas como las de la tarjeta
 * (siempre son mejores: 960 px contra un recorte de 261), si no las de la tarjeta.
 */
export function facebookGallery(
  pictures: readonly string[],
  item: FacebookItemView | null
): readonly string[] {
  if (!item || item.status === 'pending' || !item.photos.length) return pictures
  return item.photos.length >= pictures.length ? item.photos.map(photo => photo.url) : pictures
}

/**
 * Las fotos de una propiedad que junta avisos de varios portales (alquileres) con las copiadas de
 * cada aviso de Facebook en lugar de su recorte de 261 px, con la regla de `facebookGallery`: las de
 * un aviso van juntas donde iba la primera de él. Un aviso cuya foto de tarjeta ya no se muestra (la
 * firma de Facebook vence a los ~4 días) igual suma las copiadas, al final: ésas no vencen.
 *
 * `hrefs` son los enlaces de los avisos de la propiedad, en orden; `photoOf` arma la foto con el
 * aviso del que viene. Sin nada que cambiar devuelve la misma lista.
 */
export function withFacebookPhotos<T extends { url: string; sourceUrl: string }>(
  photos: readonly T[],
  hrefs: readonly string[],
  itemOf: (id: string) => FacebookItemView | null,
  photoOf: (url: string, href: string) => T
): readonly T[] {
  const own = new Map<string, string[]>()
  for (const photo of photos) {
    const id = facebookItemIdFromUrl(photo.sourceUrl)
    if (id) own.set(id, [...(own.get(id) ?? []), photo.url])
  }
  const replaced = new Map<string, { href: string; urls: readonly string[] }>()
  const asked = new Set<string>()
  for (const href of hrefs) {
    const id = facebookItemIdFromUrl(href)
    if (!id || asked.has(id)) continue
    asked.add(id)
    const card = own.get(id) ?? []
    const urls = facebookGallery(card, itemOf(id))
    if (urls !== card) replaced.set(id, { href, urls })
  }
  if (!replaced.size) return photos
  const out: T[] = []
  const placed = new Set<string>()
  const put = (id: string) => {
    const entry = replaced.get(id)!
    placed.add(id)
    for (const url of entry.urls) out.push(photoOf(url, entry.href))
  }
  for (const photo of photos) {
    const id = facebookItemIdFromUrl(photo.sourceUrl)
    if (!id || !replaced.has(id)) out.push(photo)
    else if (!placed.has(id)) put(id)
  }
  for (const id of replaced.keys()) if (!placed.has(id)) put(id)
  return out
}

const sameLabel = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0

/**
 * Los datos de la tarjeta con lo que dice la ficha: el estado de Facebook («Usado - Como nuevo»)
 * dice más que el «Usado» de la tarjeta, así que lo reemplaza; la marca sólo se suma si faltaba.
 * `published` es la antigüedad ya escrita (utils/publishedAgo.ts): no depende de que la ficha esté
 * leída, y va última para no correr los datos que ya se estaban leyendo.
 */
export function withFacebookFacts(
  facts: readonly QuickViewFact[],
  item: FacebookItemView | null,
  labels: { condition: string; brand: string; published: string },
  published: string | null = null
): readonly QuickViewFact[] {
  const read = item?.status === 'pending' ? null : item
  const condition = read?.condition ?? null
  const brand = read?.brand ?? null
  if (!condition && !brand && !published) return facts
  const out = facts.map(fact =>
    condition && sameLabel(fact.label, labels.condition)
      ? { label: fact.label, value: condition }
      : fact
  )
  const add = (label: string, value: string | null) => {
    if (value && !out.some(fact => sameLabel(fact.label, label))) out.push({ label, value })
  }
  add(labels.condition, condition)
  add(labels.brand, brand)
  add(labels.published, published)
  return out
}
