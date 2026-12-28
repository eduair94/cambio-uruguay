// "Ver teléfono" de un negocio con ficha en Google Maps (armadores de muebles, desarmaderos y
// /negocios-uruguay): se consulta Place Details EN VIVO al tocar el botón y no se guarda nada (las
// políticas de Places no permiten archivar esos campos; ver docs/app/MOVING_SERVICES.md, mismo proxy y
// mismo criterio).
// Sólo place ids que el directorio publica hoy: un visitante no puede usar estas rutas para
// consultar cualquier negocio.
// Límites por proceso y por directorio (como movingReviews): 10 por IP por minuto, 60 en total.
import {
  type H3Event,
  defineEventHandler,
  getRequestIP,
  getRouterParam,
  setResponseHeader,
  setResponseStatus,
} from 'h3'
import { googlePlacesBase } from './googlePlaces'
import { createIpRateLimit } from './ipRateLimit'

export const PLACE_CONTACT_FIELDS =
  'name,formatted_phone_number,international_phone_number,website,url'
const PLACE_ID = /^[\w-]{10,200}$/

export interface PlaceContactBody {
  ok: boolean
  phone: string | null
  internationalPhone: string | null
  website: string | null
  mapsUrl: string | null
  /** Un renglón por día, como lo escribe Google. Sólo en los directorios que lo piden. */
  hours?: string[]
  error?: 'invalid_request' | 'not_found' | 'not_configured' | 'rate_limited' | 'upstream'
}

type Fetcher = (
  url: string,
  options: { params: Record<string, string>; timeout: number }
) => Promise<unknown>

const empty = (error: PlaceContactBody['error']): PlaceContactBody => ({
  ok: false,
  phone: null,
  internationalPhone: null,
  website: null,
  mapsUrl: null,
  error,
})
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() ? value.trim() : null
const httpUrl = (value: unknown): string | null => {
  const raw = text(value)
  return raw && /^https?:\/\//i.test(raw) ? raw : null
}

const weekOf = (value: unknown): string[] => {
  const days = (value as { weekday_text?: unknown } | null | undefined)?.weekday_text
  return Array.isArray(days) ? days.flatMap(day => text(day) ?? []).slice(0, 7) : []
}

export function createPlaceContactService(options: {
  fetcher: Fetcher
  /** `scope`: el rubro, en un directorio con más de una lista. */
  allowed: (placeId: string, scope: string) => Promise<boolean>
  /** Pide además el horario de la semana (Google lo cobra junto con el teléfono). */
  hours?: boolean
  now?: () => number
  perIp?: number
  global?: number
  /** Tope por día entre todos: miles de fichas que un robot puede recorrer. Sin él, no hay. */
  daily?: number
}) {
  const now = options.now ?? Date.now
  const perIp = options.perIp ?? 10
  const globalMax = options.global ?? 60
  const hits = new Map<string, { count: number; resetAt: number }>()
  let globalHits = { count: 0, resetAt: 0 }
  const today = createIpRateLimit({ max: options.daily ?? Infinity, windowMs: 24 * 60 * 60_000 })

  const take = (ip: string): boolean => {
    const time = now()
    if (globalHits.resetAt <= time) globalHits = { count: 0, resetAt: time + 60_000 }
    const hit = hits.get(ip)
    const current = !hit || hit.resetAt <= time ? { count: 0, resetAt: time + 60_000 } : hit
    if (current.count >= perIp || globalHits.count >= globalMax) return false
    if (!today('all', time)) return false
    current.count++
    globalHits.count++
    if (hits.size > 2_000) hits.clear()
    hits.set(ip, current)
    return true
  }

  return {
    async read(input: {
      placeId: string
      ip: string
      gmapsBase: string
      scope?: string
    }): Promise<{ status: number; body: PlaceContactBody }> {
      if (!PLACE_ID.test(input.placeId)) return { status: 400, body: empty('invalid_request') }
      if (!input.gmapsBase) return { status: 503, body: empty('not_configured') }
      if (!(await options.allowed(input.placeId, input.scope ?? '')))
        return { status: 404, body: empty('not_found') }
      if (!take(input.ip)) return { status: 429, body: empty('rate_limited') }
      let data: { status?: unknown; result?: Record<string, unknown> } | null = null
      try {
        const url = `${input.gmapsBase.replace(/\/+$/, '')}/placeDetails`
        data = (await options.fetcher(url, {
          params: {
            place_id: input.placeId,
            fields: options.hours ? `${PLACE_CONTACT_FIELDS},opening_hours` : PLACE_CONTACT_FIELDS,
            language: 'es',
          },
          timeout: 15_000,
        })) as typeof data
      } catch {
        data = null
      }
      if (!data || data.status !== 'OK' || !data.result)
        return { status: 502, body: empty('upstream') }
      return {
        status: 200,
        body: {
          ok: true,
          phone: text(data.result.formatted_phone_number),
          internationalPhone: text(data.result.international_phone_number),
          website: httpUrl(data.result.website),
          mapsUrl: httpUrl(data.result.url),
          ...(options.hours ? { hours: weekOf(data.result.opening_hours) } : {}),
        },
      }
    },
  }
}

/** Los place ids publicados se releen cada 10 minutos: el snapshot cambia una vez por día o menos. */
const ALLOW_LIST_MS = 600_000

/**
 * La ruta `/api/<directorio>/contacto/<placeId>`: el mismo servicio para cada directorio, con SU
 * lista de negocios publicados. Si la lista no se puede leer, no se consulta a Google por nadie.
 */
export function definePlaceContactHandler(
  readPlaceIds: (scope: string) => Promise<ReadonlySet<string>>,
  options: {
    /** De qué lista es el pedido, en un directorio con más de una (el rubro de /negocios-uruguay). */
    scope?: (event: H3Event) => string
    hours?: boolean
    daily?: number
    /** Lo que se contesta cuando Google dio el contacto; sin esto, el contacto. */
    answer?: (contact: PlaceContactBody, placeId: string, scope: string) => Promise<unknown>
  } = {}
) {
  const allowLists = new Map<string, { ids: ReadonlySet<string>; at: number }>()
  const published = async (scope: string): Promise<ReadonlySet<string>> => {
    const known = allowLists.get(scope)
    if (known && Date.now() - known.at < ALLOW_LIST_MS) return known.ids
    const ids = await readPlaceIds(scope)
    allowLists.set(scope, { ids, at: Date.now() })
    return ids
  }
  const service = createPlaceContactService({
    fetcher: (url, request) => $fetch(url, { params: request.params, timeout: request.timeout }),
    allowed: async (placeId, scope) =>
      (await published(scope).catch(() => new Set<string>())).has(placeId),
    hours: options.hours,
    daily: options.daily,
  })
  return defineEventHandler(async event => {
    setResponseHeader(event, 'Cache-Control', 'no-store, max-age=0')
    setResponseHeader(event, 'CDN-Cache-Control', 'no-store')
    setResponseHeader(event, 'X-Robots-Tag', 'noindex')
    const placeId = getRouterParam(event, 'placeId') ?? ''
    const scope = options.scope?.(event) ?? ''
    const { status, body } = await service.read({
      placeId,
      ip: getRequestIP(event, { xForwardedFor: true }) || 'unknown',
      gmapsBase: googlePlacesBase(),
      scope,
    })
    setResponseStatus(event, status)
    return body.ok && options.answer ? options.answer(body, placeId, scope) : body
  })
}

/** Los `placeId` de un snapshot `{ entries: [{ placeId }] }`. */
export const placeIdsOf = (doc: unknown): ReadonlySet<string> =>
  new Set(
    ((doc as { entries?: Array<{ placeId?: string | null }> } | null)?.entries ?? []).flatMap(
      entry => (entry.placeId ? [entry.placeId] : [])
    )
  )
