// Lo que la vista rápida sabe de un aviso de Facebook Marketplace más allá de su tarjeta: todas las
// fotos (copiadas a fotos.cambio-uruguay.com, porque las de Facebook vencen a los ~4 días), lo que
// escribió el vendedor, el estado y la marca. Lo lee el job `currency-fb-photos` de la ficha del
// aviso (docs/app/FB_FOTOS.md); acá sólo se proyecta y se mezcla con lo de la tarjeta.
import type { QuickViewFact } from '~/utils/directoryQuickView'

/** Donde Cloudflare sirve el bucket de las fotos copiadas. */
export const FB_PHOTOS_BASE = 'https://fotos.cambio-uruguay.com/'

const ITEM_URL =
  /^https:\/\/(?:www\.|m\.|web\.)?facebook\.com\/marketplace\/item\/(\d{6,20})(?:[/?#]|$)/

/** El id del aviso si el enlace es una ficha de Marketplace; null para cualquier otro. */
export function facebookItemIdFromUrl(url: string | null | undefined): string | null {
  return url ? (ITEM_URL.exec(url)?.[1] ?? null) : null
}

export const FB_ITEM_ID = /^\d{6,20}$/

/** Un nombre del bucket tal como lo escribe el job: `fb/<id>/<hash>.<ext>`. */
const PHOTO_NAME = /^fb\/\d{6,20}\/[0-9a-f]{16}\.(?:jpg|png|webp)$/

export interface FacebookItemPhotoView {
  url: string
  width: number | null
  height: number | null
}

export interface FacebookItemView {
  /** ok: leído; pending: todavía no (o la última lectura falló); gone: vendido o pausado. */
  status: 'ok' | 'pending' | 'gone'
  photos: FacebookItemPhotoView[]
  description: string | null
  condition: string | null
  brand: string | null
  readAt: string | null
}

const text = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null
const size = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.round(value) : null

/**
 * La respuesta pública de /api/facebook/aviso/<id>, campo por campo: nada más de lo que guarda el
 * job (ids de B2, fallas, pedidos) sale del servidor.
 */
export function publicFacebookItem(
  doc: Record<string, unknown> | null | undefined
): FacebookItemView {
  const empty: FacebookItemView = {
    status: 'pending',
    photos: [],
    description: null,
    condition: null,
    brand: null,
    readAt: null,
  }
  if (!doc || !doc.readAt) return empty
  if (doc.gone === true) return { ...empty, status: 'gone', readAt: String(doc.readAt) }
  if (doc.found !== true) return empty
  const photos = (Array.isArray(doc.photos) ? doc.photos : []).flatMap(photo => {
    const name = typeof photo?.name === 'string' ? photo.name : ''
    return PHOTO_NAME.test(name)
      ? [{ url: FB_PHOTOS_BASE + name, width: size(photo.width), height: size(photo.height) }]
      : []
  })
  return {
    status: 'ok',
    photos,
    description: text(doc.description, 2_000),
    condition: text(doc.conditionLabel, 80),
    brand: text(doc.brand, 80),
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
  if (!item || item.status !== 'ok' || !item.photos.length) return pictures
  return item.photos.length >= pictures.length ? item.photos.map(photo => photo.url) : pictures
}

const sameLabel = (a: string, b: string) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0

/**
 * Los datos de la tarjeta con lo que dice la ficha: el estado de Facebook («Usado - Como nuevo»)
 * dice más que el «Usado» de la tarjeta, así que lo reemplaza; la marca sólo se suma si faltaba.
 */
export function withFacebookFacts(
  facts: readonly QuickViewFact[],
  item: FacebookItemView | null,
  labels: { condition: string; brand: string }
): readonly QuickViewFact[] {
  if (!item || item.status !== 'ok' || (!item.condition && !item.brand)) return facts
  const out = facts.map(fact =>
    item.condition && sameLabel(fact.label, labels.condition)
      ? { label: fact.label, value: item.condition }
      : fact
  )
  if (item.condition && !out.some(fact => sameLabel(fact.label, labels.condition)))
    out.push({ label: labels.condition, value: item.condition })
  if (item.brand && !out.some(fact => sameLabel(fact.label, labels.brand)))
    out.push({ label: labels.brand, value: item.brand })
  return out
}
