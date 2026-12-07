// Cómo sale un feed público por HTTP: las mismas cabeceras para los cuatro feeds y el OPML.
// Ver docs/app/RSS_FEEDS.md, «HTTP».
import { createHash } from 'node:crypto'
import type { H3Event } from 'h3'

/**
 * Caché de un feed sano: 15 minutos en el navegador y en el borde, y hasta una hora sirviendo la
 * copia vieja mientras se revalida. Ningún feed cambia más de una vez por hora, y un lector que
 * pide cada 5 minutos no tiene por qué llegar a Mongo cada 5 minutos.
 */
export const FEED_CACHE_CONTROL =
  'public, max-age=900, s-maxage=900, stale-while-revalidate=3600, stale-if-error=86400'

/**
 * Manda un feed (o el OPML) con sus cabeceras y contesta 304 si el cliente ya tiene esta misma
 * versión (`If-None-Match` contra el ETag, o `If-Modified-Since` contra `lastModified`). La
 * mayoría de los lectores (Feedly, Inoreader, NetNewsWire, Miniflux…) piden condicional, así que
 * casi todos los pedidos terminan en una respuesta vacía.
 *
 * `access-control-allow-origin: *` porque un feed es un dato público y hay lectores que corren en
 * el navegador; `x-robots-tag: noindex` porque el XML no es una página para el buscador (la
 * página equivalente ya está indexada).
 */
export function sendFeed(
  event: H3Event,
  body: string,
  opts: { contentType: string; lastModified?: Date | null }
): string {
  const etag = `W/"${createHash('sha1').update(body).digest('base64url').slice(0, 27)}"`
  setResponseHeaders(event, {
    'content-type': opts.contentType,
    'cache-control': FEED_CACHE_CONTROL,
    etag,
    'x-robots-tag': 'noindex',
    'access-control-allow-origin': '*',
    'x-content-type-options': 'nosniff',
  })
  const lastModified = opts.lastModified
  if (lastModified && Number.isFinite(lastModified.getTime())) {
    setResponseHeader(event, 'last-modified', lastModified.toUTCString())
  }

  const ifNoneMatch = getRequestHeader(event, 'if-none-match')
  const ifModifiedSince = getRequestHeader(event, 'if-modified-since')
  const notModified = ifNoneMatch
    ? ifNoneMatch.split(',').some(tag => tag.trim() === etag || tag.trim() === '*')
    : !!(
        ifModifiedSince &&
        lastModified &&
        Math.floor(lastModified.getTime() / 1000) <= Math.floor(Date.parse(ifModifiedSince) / 1000)
      )
  if (notModified) {
    setResponseStatus(event, 304)
    return ''
  }
  return body
}

/**
 * La fuente del feed no contestó. NO se manda un feed vacío: un lector lo tomaría como "no hay
 * nada" y algunos borran lo que ya mostraban. Un 503 con `Retry-After` hace que reintente, y el
 * `stale-if-error` del pedido sano anterior deja que el borde siga sirviendo esa copia.
 */
export function feedUnavailable(event: H3Event): never {
  setResponseHeaders(event, { 'cache-control': 'no-store', 'retry-after': '300' })
  throw createError({ statusCode: 503, statusMessage: 'Feed temporalmente no disponible' })
}
