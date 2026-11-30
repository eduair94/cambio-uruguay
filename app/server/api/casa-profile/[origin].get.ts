// El perfil de una entidad para el bloque «Cómo cambiar en <casa>» (components/casa/HowItWorks.vue).
//
// Existe para que `utils/casasDirectory.ts` no viaje al navegador: el bloque sale en las páginas de
// cotización de cada casa, y lo que necesita de ese archivo son ocho frases. Es dato estático del
// build (sin base ni API detrás), así que se deja cachear un día; cambia con un deploy.
import { buildCasaProfile } from '../../../utils/casaProfile'

/** Los orígenes son `brou`, `cambio_principal`, `cambio18`: letras, dígitos y guion bajo. */
const ORIGIN_RE = /^[a-z0-9_]{1,40}$/

export default defineEventHandler(event => {
  const origin = String(getRouterParam(event, 'origin') ?? '').toLowerCase()
  if (!ORIGIN_RE.test(origin)) {
    throw createError({ statusCode: 404, statusMessage: 'Casa no encontrada' })
  }
  setResponseHeader(event, 'Cache-Control', 'public, max-age=3600, s-maxage=86400')
  return buildCasaProfile(origin)
})
