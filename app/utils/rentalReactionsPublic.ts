// Lo único que se publica de `rentalreactionvideos` (la colección que escribe
// `currency-rental-reactions`, ver docs/app/RENTAL_REACTIONS.md): qué video de qué canal mostró un
// aviso del directorio, y desde qué segundo. Campo por campo: el texto del aviso original que se leyó
// en pantalla, los candidatos descartados, las razones del modelo y el costo NO salen de acá.
//
// Un vínculo sólo existe si Claude dijo «mismo» comparando cuadros del video con las fotos del aviso
// (el job no guarda otra cosa en `matches`). Igual, la ficha lo dice como lo que es: el aviso
// «apareció» en el video, no que el canal opine algo de esta publicación en particular.

const VIDEO_URL = /^https:\/\/www\.tiktok\.com\/@[\w.-]{1,80}\/video\/\d{15,25}$/
const HANDLE = /^[\w.-]{1,80}$/
const VIDEO_ID = /^\d{15,25}$/

export interface PublicReactionChannel {
  name: string
  tiktok: string
  tiktokUrl: string
  instagram: string | null
  instagramUrl: string | null
  blurb: string
}

export interface PublicReactionVideo {
  videoId: string
  url: string
  title: string
  publishedAt: string
  channel: PublicReactionChannel
}

/** En la ficha: el video y el segundo en que aparece este aviso. */
export interface PublicListingVideo extends PublicReactionVideo {
  startSec: number
}

/** En el hub: cada aviso que el video mostró y el directorio tiene. */
export interface PublicFoundListing {
  key: string
  /** Otras fichas del directorio con el MISMO inmueble (el anunciante lo publicó varias veces). */
  copies: number
  startSec: number
  neighborhood: string | null
  bedrooms: number | null
  price: number | null
}

export interface PublicFeedVideo extends PublicReactionVideo {
  /** Cuántos avisos muestra el video (los encontrados y los que no). */
  shown: number
  found: PublicFoundListing[]
}

interface StoredMatch {
  key?: unknown
  listingIds?: unknown
}

interface StoredSegment {
  startSec?: unknown
  neighborhood?: unknown
  bedrooms?: unknown
  price?: unknown
  currency?: unknown
  matches?: unknown
}

export interface StoredReactionVideo {
  videoId?: unknown
  url?: unknown
  title?: unknown
  publishedAt?: unknown
  channel?: { name?: unknown; tiktok?: unknown; instagram?: unknown; blurb?: unknown } | null
  segments?: unknown
}

const text = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : ''
const int = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
    ? value
    : null

export function publicChannel(raw: StoredReactionVideo['channel']): PublicReactionChannel | null {
  const name = text(raw?.name, 80)
  const tiktok = text(raw?.tiktok, 80)
  if (!name || !HANDLE.test(tiktok)) return null
  const instagram = HANDLE.test(text(raw?.instagram, 80)) ? text(raw?.instagram, 80) : null
  return {
    name,
    tiktok,
    tiktokUrl: `https://www.tiktok.com/@${tiktok}`,
    instagram,
    instagramUrl: instagram ? `https://www.instagram.com/${instagram}/` : null,
    blurb: text(raw?.blurb, 300),
  }
}

function publicVideo(doc: StoredReactionVideo): PublicReactionVideo | null {
  const videoId = text(doc?.videoId, 32)
  const url = text(doc?.url, 200)
  const channel = publicChannel(doc?.channel)
  const published = new Date(text(doc?.publishedAt, 40))
  if (!VIDEO_ID.test(videoId) || !VIDEO_URL.test(url) || !url.endsWith(`/${videoId}`) || !channel)
    return null
  if (Number.isNaN(published.getTime())) return null
  return {
    videoId,
    url,
    title: text(doc?.title, 120) || channel.name,
    publishedAt: published.toISOString(),
    channel,
  }
}

const segmentsOf = (doc: StoredReactionVideo): StoredSegment[] =>
  Array.isArray(doc?.segments) ? (doc.segments as StoredSegment[]).filter(Boolean) : []

const matchesOf = (segment: StoredSegment): StoredMatch[] =>
  Array.isArray(segment?.matches) ? (segment.matches as StoredMatch[]).filter(Boolean) : []

function matchHits(match: StoredMatch, key: string, listingIds: ReadonlySet<string>): boolean {
  if (text(match.key, 200) === key) return true
  return (
    Array.isArray(match.listingIds) &&
    match.listingIds.some(id => typeof id === 'string' && listingIds.has(id))
  )
}

/** Los videos donde aparece ESTE aviso (por su clave o por cualquiera de sus publicaciones), el más nuevo primero. */
export function videosForListing(
  docs: readonly StoredReactionVideo[],
  property: { key: string; listingIds: readonly string[] }
): PublicListingVideo[] {
  const ids = new Set(property.listingIds)
  const out: PublicListingVideo[] = []
  for (const doc of docs) {
    const video = publicVideo(doc)
    if (!video) continue
    const segment = segmentsOf(doc).find(item =>
      matchesOf(item).some(match => matchHits(match, property.key, ids))
    )
    if (!segment) continue
    out.push({ ...video, startSec: int(segment.startSec, 0, 3_600) ?? 0 })
  }
  return out.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
}

/**
 * El feed del hub. `resolve` lleva una clave o publicación guardada a la clave VIGENTE de la ficha
 * (null si el aviso ya no está): la URL de una ficha puede cambiar entre corridas del directorio, y un
 * enlace a una ficha que ya no existe es un 404.
 */
export function feedVideos(
  docs: readonly StoredReactionVideo[],
  resolve: (match: { key: string; listingIds: string[] }) => string | null
): PublicFeedVideo[] {
  const out: PublicFeedVideo[] = []
  for (const doc of docs) {
    const video = publicVideo(doc)
    if (!video) continue
    const segments = segmentsOf(doc)
    const found: PublicFoundListing[] = []
    // Un enlace por aviso DEL VIDEO: el mismo departamento publicado cinco veces es una línea con
    // «y 4 publicaciones más», no cinco líneas iguales (Jacinto Vera, Parte 8, medido 2026-12-01).
    for (const segment of segments) {
      const keys: string[] = []
      for (const match of matchesOf(segment)) {
        const key = resolve({
          key: text(match.key, 200),
          listingIds: Array.isArray(match.listingIds)
            ? match.listingIds.filter((id): id is string => typeof id === 'string')
            : [],
        })
        if (key && !keys.includes(key) && !found.some(item => item.key === key)) keys.push(key)
      }
      if (!keys.length) continue
      found.push({
        key: keys[0]!,
        copies: keys.length - 1,
        startSec: int(segment.startSec, 0, 3_600) ?? 0,
        neighborhood: placeName(text(segment.neighborhood, 60)),
        bedrooms: int(segment.bedrooms, 0, 10),
        price:
          segment.currency === 'UYU' || segment.currency == null
            ? int(segment.price, 1, 10_000_000)
            : null,
      })
    }
    out.push({ ...video, shown: segments.length, found })
  }
  return out.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
}

/** El barrio como lo escribe la etiqueta del canal («CENTRO») pasa a «Centro»; el resto, tal cual. */
export function placeName(value: string): string | null {
  const clean = value.trim()
  if (!clean) return null
  if (clean !== clean.toUpperCase()) return clean
  return clean
    .toLowerCase()
    .replace(
      /(^|[\s-])(\p{L})/gu,
      (_all, lead: string, letter: string) => lead + letter.toUpperCase()
    )
}

/** Los canales del feed, sin repetir, en el orden en que aparecen. */
export function feedChannels(videos: readonly PublicReactionVideo[]): PublicReactionChannel[] {
  const out: PublicReactionChannel[] = []
  for (const video of videos)
    if (!out.some(channel => channel.tiktok === video.channel.tiktok)) out.push(video.channel)
  return out
}

/** «1:24» */
export function formatVideoSecond(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

/** Reproductor oficial de TikTok, sólo cuando la persona lo pide (no carga nada de TikTok antes). */
export function tiktokPlayerUrl(videoId: string): string | null {
  return VIDEO_ID.test(videoId)
    ? `https://www.tiktok.com/player/v1/${videoId}?music_info=0&description=0&rel=0`
    : null
}
