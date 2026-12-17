// La foto de un artículo del SIPC, servida desde el sitio: /precios-foto/<imagen>.
//
// Por qué no se enlaza directo a precios.uy (ver `PRECIOS_PHOTO_ORIGIN`): el
// origen es un Apache sin cabeceras de caché, y cada visita de una tabla de 25
// artículos serían 25 pedidos a un servidor del Estado. Acá se pide una vez y la
// guarda Cloudflare (la ruta termina en .jpg/.png, que el borde cachea), con un
// mes de vida: las fotos del catálogo no cambian de nombre.
//
// Fuera de `/api/` a propósito: robots.txt cierra `/api/` y el `image` del
// marcado de `/precio/<slug>` tiene que ser rastreable.
import {
  PRECIOS_PHOTO_ORIGIN,
  preciosPhotoFile,
  preciosPhotoMime,
} from '../../../utils/preciosStores'

/** Una foto del catálogo pesa ~20 KB; algo diez veces más grande no es una foto del catálogo. */
const MAX_BYTES = 1_500_000

export default defineEventHandler(async event => {
  const file = preciosPhotoFile(getRouterParam(event, 'file'))
  if (!file) throw createError({ statusCode: 404 })

  const response = await fetch(`${PRECIOS_PHOTO_ORIGIN}${encodeURIComponent(file)}`, {
    headers: {
      'User-Agent':
        'CambioUruguayBot/1.0 (+https://cambio-uruguay.com/precios-de-supermercado-uruguay)',
    },
    signal: AbortSignal.timeout(8000),
  }).catch(() => null)

  const type = response?.headers.get('content-type') ?? ''
  if (!response?.ok || !type.startsWith('image/')) {
    // El origen contesta 404 con una página HTML: no se reenvía, y se cachea poco para que una
    // foto que el SIPC sube después aparezca sola.
    setResponseHeader(event, 'cache-control', 'public, max-age=600, s-maxage=3600')
    throw createError({ statusCode: 404 })
  }

  const bytes = Buffer.from(await response.arrayBuffer())
  if (!bytes.length || bytes.length > MAX_BYTES) throw createError({ statusCode: 404 })

  setResponseHeader(event, 'content-type', preciosPhotoMime(file))
  setResponseHeader(
    event,
    'cache-control',
    'public, max-age=604800, s-maxage=2592000, stale-while-revalidate=86400'
  )
  setResponseHeader(event, 'x-content-type-options', 'nosniff')
  return bytes
})
