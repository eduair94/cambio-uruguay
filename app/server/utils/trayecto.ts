// El trayecto en el mapa del asesor de bicicletas y monopatines: la ruta con su altura y el buscador
// de lugares, sobre servicios abiertos y gratuitos con datos de OpenStreetMap.
//
//   * BRouter (brouter.de): ruta de bicicleta CON altura en una sola llamada. Medido el 21/12/2026
//     desde el VPS: 13 trayectos uruguayos, entre 0,3 y 2,6 s.
//   * OSRM de FOSSGIS: el respaldo. Da los kilómetros y no la altura; entonces las subidas quedan en
//     `null` y las elige la persona, no se estiman.
//   * Photon (komoot): calles con número, barrios y lugares. No resuelve esquinas.
//   * Google, por el proxy del sitio (el buscador de alquileres, server/utils/rentalGeocode.ts): sólo
//     las esquinas y lo que Photon no encuentra o no contesta. Sin tope del sitio.
//
// Los tres primeros son servicios DONADOS: se llaman desde el servidor y no desde el navegador, para que haya
// una caché y un tope por minuto entre todos los visitantes. Los puntos son dato del visitante: no se
// guardan en la base ni se escriben en los registros, y los errores nunca llevan la URL.
import { haversineKm, type LatLng } from '../../utils/nearbyRates'
import {
  TRAYECTO_MAX_DESVIO_KM,
  TRAYECTO_MAX_KM,
  trayectoEsEsquina,
  trayectoLugares,
  trayectoLugaresDeGoogle,
  trayectoPuntoParam,
  trayectoSubidas,
  type TrayectoCoord,
  type TrayectoLugar,
  type TrayectoResponse,
} from '../../utils/trayecto'
import { osrmLeg } from './osrmRoute'
import { lookupRentalGeocode } from './rentalGeocode'
import { TRANSPORT_ROUTER_ATTRIBUTION } from './transportSnapshot'

const BROUTER_URL = 'https://brouter.de/brouter'
const PHOTON_URL = 'https://photon.komoot.io'
const TIMEOUT_MS = 8000
const MAX_BODY = 2 * 1024 * 1024
const UA =
  'CambioUruguayBot/1.0 (+https://cambio-uruguay.com/bicicletas-electricas-uruguay; e-bike commute helper)'
/** Llamadas por minuto y por proceso a cada servicio, sumando a todos los visitantes. */
const MAX_PER_MINUTE = { ruta: 30, lugares: 90 } as const
const CACHE_MS = { ruta: 24 * 60 * 60_000, lugares: 60 * 60_000 } as const
const CACHE_MAX = 256

const BROUTER_ATTRIBUTION = {
  label: 'Ruta y altura calculadas con BRouter sobre datos de OpenStreetMap (ODbL)',
  url: 'https://brouter.de/',
}

export class TrayectoError extends Error {
  constructor(
    readonly statusCode: 429 | 503,
    /** El HTTP que contestó el servicio, sólo para el registro. */
    readonly upstream?: number
  ) {
    super(statusCode === 429 ? 'Limit reached' : 'Temporarily unavailable')
  }
}

interface Track {
  meters: number
  coordinates: TrayectoCoord[]
  subidas: TrayectoResponse['subidas']
  attribution: TrayectoResponse['attribution']
}

export type FetchJson = (url: string) => Promise<unknown>
type Osrm = typeof osrmLeg
type Google = (text: string, visitante: string) => Promise<TrayectoLugar[]>

/** El límite de ese buscador es por visitante: por eso va quién pregunta. */
const buscarEnGoogle: Google = async (text, visitante) =>
  trayectoLugaresDeGoogle(
    (await lookupRentalGeocode({ q: text, autocomplete: '1' }, visitante)).items
  )

const fetchJson: FetchJson = async url => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    redirect: 'error',
    headers: { accept: 'application/json', 'user-agent': UA },
  })
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined)
    throw new TrayectoError(503, response.status)
  }
  const text = await response.text()
  if (text.length > MAX_BODY) throw new TrayectoError(503)
  return JSON.parse(text)
}

/** `fetch` tira un TypeError cuando la conexión se corta; un tope de tiempo o un HTTP malo, no. */
const esCorteDeRed = (error: unknown) => error instanceof TypeError

/** Por qué falló, para el registro: un código o un nombre, nunca el mensaje (puede traer la URL). */
function motivo(error: unknown): string {
  if (error instanceof TrayectoError) return `http ${error.upstream ?? 'sin datos'}`
  const code = ((error as Error | null)?.cause as { code?: unknown } | undefined)?.code
  return typeof code === 'string' ? code : ((error as Error | null)?.name ?? 'desconocido')
}

const failed = (reason: string): TrayectoResponse => ({
  ok: false,
  reason,
  km: null,
  subidas: null,
  linea: [],
  attribution: [],
})

function brouterTrack(raw: unknown): Track | null {
  const feature = (
    raw as {
      features?: {
        properties?: Record<string, unknown>
        geometry?: { coordinates?: TrayectoCoord[] }
      }[]
    } | null
  )?.features?.[0]
  const coordinates = feature?.geometry?.coordinates
  const meters = Number(feature?.properties?.['track-length'])
  if (!Array.isArray(coordinates) || coordinates.length < 2 || !(meters > 0)) return null
  return {
    meters,
    coordinates,
    subidas: trayectoSubidas(
      coordinates,
      meters,
      Number(feature?.properties?.['filtered ascend']),
      Number(feature?.properties?.['plain-ascend'])
    ),
    attribution: [BROUTER_ATTRIBUTION],
  }
}

/** Una caché acotada con vencimiento y el tope por minuto de un servicio. */
function createBudget<T>(perMinute: number, ttl: number, now: () => number) {
  const cache = new Map<string, { until: number; value: T }>()
  let window = { until: 0, count: 0 }
  return {
    get(key: string): T | undefined {
      const hit = cache.get(key)
      return hit && hit.until > now() ? hit.value : undefined
    },
    set(key: string, value: T) {
      if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value!)
      cache.set(key, { until: now() + ttl, value })
    },
    spend() {
      if (window.until <= now()) window = { until: now() + 60_000, count: 0 }
      if (window.count >= perMinute) throw new TrayectoError(429)
      window.count++
    },
  }
}

export function createTrayectoService(
  get: FetchJson = fetchJson,
  osrm: Osrm = osrmLeg,
  now: () => number = Date.now,
  google: Google = buscarEnGoogle
) {
  const rutas = createBudget<TrayectoResponse>(MAX_PER_MINUTE.ruta, CACHE_MS.ruta, now)
  const lugares = createBudget<TrayectoLugar[]>(MAX_PER_MINUTE.lugares, CACHE_MS.lugares, now)

  async function track(from: LatLng, to: LatLng): Promise<Track | null> {
    const lonlats = [from, to].map(p => `${p.lng},${p.lat}`).join('%7C')
    const url = `${BROUTER_URL}?lonlats=${lonlats}&profile=trekking&alternativeidx=0&format=geojson`
    let causa = 'respuesta sin ruta'
    try {
      // Un corte de conexión se reintenta una vez: sin BRouter no hay subidas.
      const raw = await get(url).catch(error => {
        if (esCorteDeRed(error)) return get(url)
        throw error
      })
      const main = brouterTrack(raw)
      if (main) return main
    } catch (error) {
      causa = motivo(error)
    }
    // Que el respaldo tape a BRouter no puede ser mudo: sin él no hay subidas. Nunca los puntos.
    console.warn(`[movilidad.trayecto] BRouter sin ruta (${causa}); se usa OSRM, sin altura`)
    const leg = await osrm(
      'routed-bike',
      { lat: from.lat, lon: from.lng },
      { lat: to.lat, lon: to.lng },
      { userAgent: UA, geometry: true }
    )
    if (!leg || leg.coordinates.length < 2) return null
    return {
      meters: leg.meters,
      coordinates: leg.coordinates,
      subidas: null,
      attribution: [TRANSPORT_ROUTER_ATTRIBUTION['osrm-fossgis']!],
    }
  }

  return {
    async ruta(from: LatLng, to: LatLng): Promise<TrayectoResponse> {
      const straight = haversineKm(from, to)
      if (straight < 0.05) return failed('La salida y la llegada son casi el mismo punto.')
      if (straight > TRAYECTO_MAX_KM)
        return failed(
          `Son más de ${TRAYECTO_MAX_KM} km en línea recta: demasiado para un viaje diario.`
        )
      const key = `${trayectoPuntoParam(from)};${trayectoPuntoParam(to)}`
      const cached = rutas.get(key)
      if (cached) return cached
      rutas.spend()
      const found = await track(from, to)
      if (!found)
        return failed(
          'No pudimos calcular la ruta entre esos dos puntos. Probá mover uno a una calle cercana, o elegí los kilómetros a mano.'
        )
      const end = (c: TrayectoCoord): LatLng => ({ lat: c[1], lng: c[0] })
      const desvio = Math.max(
        haversineKm(from, end(found.coordinates[0]!)),
        haversineKm(to, end(found.coordinates[found.coordinates.length - 1]!))
      )
      const value: TrayectoResponse =
        desvio > TRAYECTO_MAX_DESVIO_KM
          ? failed(
              'Uno de los puntos quedó lejos de cualquier calle. Movelo y calculamos de nuevo.'
            )
          : {
              ok: true,
              reason: null,
              km: Math.round(found.meters / 100) / 10,
              subidas: found.subidas,
              linea: found.coordinates.map(c => [c[1], c[0]]),
              attribution: found.attribution,
            }
      // La ruta del respaldo no se guarda: en un rato BRouter vuelve y trae también las subidas.
      if (!value.ok || value.subidas) rutas.set(key, value)
      return value
    },

    /** Lo que se escribe en el buscador. */
    async buscar(text: string, visitante: string): Promise<TrayectoLugar[]> {
      const photon = () => buscarEnPhoton(text)
      const enGoogle = () => google(text, visitante)
      const [first, second] = trayectoEsEsquina(text) ? [enGoogle, photon] : [photon, enGoogle]
      let failure: unknown
      const found = await first().catch(error => {
        failure = error
        return []
      })
      if (found.length) return found
      try {
        return await second()
      } catch (error) {
        // Uno contestó que no hay nada: eso es una respuesta. Si fallaron los dos, es una caída.
        if (failure) throw failure instanceof TrayectoError ? failure : new TrayectoError(503)
        console.warn('[movilidad.trayecto] segundo buscador sin respuesta', {
          status: (error as { statusCode?: number }).statusCode ?? null,
        })
        return []
      }
    },

    /** Cómo se llama el punto que alguien tocó en el mapa. */
    async nombrar(point: LatLng): Promise<TrayectoLugar[]> {
      return lookup(
        `p:${trayectoPuntoParam(point)}`,
        `/reverse?${new URLSearchParams({ lat: String(point.lat), lon: String(point.lng), limit: '1' })}`
      )
    },
  }

  function buscarEnPhoton(text: string) {
    // Sesgado a Montevideo, donde está la mayoría, sin dejar afuera al resto del país.
    return lookup(
      `q:${text.toLocaleLowerCase('es')}`,
      `/api/?${new URLSearchParams({
        q: text,
        limit: '10',
        countrycode: 'UY',
        lat: '-34.89',
        lon: '-56.17',
        zoom: '12',
        location_bias_scale: '0.4',
      })}`
    )
  }

  async function lookup(key: string, path: string): Promise<TrayectoLugar[]> {
    const cached = lugares.get(key)
    if (cached) return cached
    lugares.spend()
    let raw: unknown
    try {
      raw = await get(PHOTON_URL + path)
    } catch {
      throw new TrayectoError(503)
    }
    const items = trayectoLugares(raw)
    lugares.set(key, items)
    return items
  }
}

export const trayectoService = createTrayectoService()
