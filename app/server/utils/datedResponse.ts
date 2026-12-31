import { createHash } from 'node:crypto'
import { defineEventHandler, handleCacheHeaders, type H3Event } from 'h3'
import { boletoEn } from '../../utils/boletoMontevideo'
import { smnEn } from '../../utils/salarioMinimoVigente'

const midnight = (day: string) => Date.parse(day + 'T00:00:00-03:00')

/**
 * La lectura cara sigue en caché aunque cambie el salario o el boleto. Al responder,
 * incluso si la lectura cruzó medianoche, se aplica la tabla vigente a esa misma copia.
 * La copia HTTP sí debe vencer a tiempo, también cuando el navegador revalida con un 304.
 */
export function defineDatedHandler<Data, Body>(
  read: (event: H3Event) => Promise<Data>,
  project: (data: Data, now: Date) => Body,
  options: {
    name: string
    maxAge: number
    staleMaxAge: number
    getKey?: (event: H3Event) => string
  }
) {
  const cached = defineCachedFunction(
    async (event: H3Event) => ({ data: await read(event), readAt: Date.now() }),
    { getKey: () => 'live', ...options, swr: true }
  )
  return defineEventHandler(async event => {
    const { data, readAt } = await cached(event)
    const now = new Date()
    const body = project(data, now)
    const wage = smnEn(now)
    const fare = boletoEn(now)
    const next = Math.min(
      wage.proximo ? midnight(wage.proximo.desde) : Infinity,
      fare.proxima ? midnight(fare.proxima.desde) : Infinity
    )
    // Nitro puede servir una lectura vencida mientras la actualiza en segundo plano.
    const expires = Math.min(next, readAt + options.maxAge * 1000)
    const maxAge = Math.max(0, Math.floor((expires - now.getTime()) / 1000))
    const modified = Math.max(readAt, midnight(wage.vigente.desde), midnight(fare.vigente.desde))
    const etag = 'W/"' + createHash('sha256').update(JSON.stringify(body)).digest('base64url') + '"'
    const unchanged = handleCacheHeaders(event, {
      etag,
      // La opción maxAge de H3 también habilitaría s-maxage en el CDN.
      cacheControls: ['must-revalidate', 'max-age=' + maxAge],
      modifiedTime: event.node.req.headers['if-none-match'] ? undefined : new Date(modified),
    })
    if (!unchanged) return body
  })
}
