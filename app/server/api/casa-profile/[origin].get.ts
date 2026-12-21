// El perfil de una entidad para el bloque «Cómo cambiar en <casa>» (components/casa/HowItWorks.vue).
//
// Existe para que `utils/casasDirectory.ts` y lo relevado de cada entidad no viajen al navegador: el
// bloque sale en las páginas de cotización de cada casa y lo que necesita de esos archivos son unas
// pocas frases. Las sucursales salen del directorio que ya sirve `/api/branches`, que está cacheado
// media hora: pedirlo acá adentro no vuelve a salir a la API.
import {
  buildCasaProfile,
  isKnownCasaOrigin,
  type CasaDirectorySlice,
} from '../../../utils/casaProfile'

/** Los orígenes son `brou`, `cambio_principal`, `cambio18`: letras, dígitos y guion bajo. */
const ORIGIN_RE = /^[a-z0-9_]{1,40}$/

export default defineEventHandler(async event => {
  const origin = String(getRouterParam(event, 'origin') ?? '').toLowerCase()
  if (!ORIGIN_RE.test(origin)) {
    throw createError({ statusCode: 404, statusMessage: 'Casa no encontrada' })
  }
  // Sin directorio el perfil sale igual, con cero sucursales: el bloque no depende de él. Y esa
  // respuesta incompleta no se guarda en el borde, para que no quede media hora publicada.
  const directory = await $fetch<CasaDirectorySlice>('/api/branches', {
    timeout: 4000,
    retry: 0,
  }).catch(() => null)
  setResponseHeader(
    event,
    'Cache-Control',
    directory ? 'public, max-age=300, s-maxage=900' : 'no-store'
  )
  if (!isKnownCasaOrigin(origin, directory)) {
    throw createError({ statusCode: 404, statusMessage: 'Casa no encontrada' })
  }
  return buildCasaProfile(origin, directory)
})
