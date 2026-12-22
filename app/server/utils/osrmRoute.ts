// Una ruta de OSRM de FOSSGIS (routing.openstreetmap.de), el ruteador público y DONADO sobre datos
// de OpenStreetMap. La usan `/api/transporte/ruta` y, de respaldo, `/api/movilidad/trayecto`; el
// hueco entre llamadas vive acá para que las dos juntas lo respeten.
const OSRM_URL = process.env.TRANSPORT_OSRM_URL || 'https://routing.openstreetmap.de'
const OSRM_GAP_MS = 400
const TIMEOUT_MS = 8000

export interface OsrmPoint {
  lat: number
  lon: number
}

export interface OsrmLeg {
  meters: number
  seconds: number
  /** Longitud y latitud, como GeoJSON. Vacío si no se pidió la geometría. */
  coordinates: [number, number][]
}

/** Desde cuándo puede salir la próxima llamada: cada una reserva su lugar antes de esperar. */
let nextCallAt = 0

const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms))

export async function osrmLeg(
  profile: string,
  from: OsrmPoint,
  to: OsrmPoint,
  options: { userAgent: string; geometry?: boolean }
): Promise<OsrmLeg | null> {
  const now = Date.now()
  const startAt = Math.max(now, nextCallAt)
  nextCallAt = startAt + OSRM_GAP_MS
  if (startAt > now) await sleep(startAt - now)

  const coordinates = `${from.lon.toFixed(6)},${from.lat.toFixed(6)};${to.lon.toFixed(6)},${to.lat.toFixed(6)}`
  const overview = options.geometry ? 'full&geometries=geojson' : 'false'
  const url = `${OSRM_URL}/${profile}/route/v1/driving/${coordinates}?overview=${overview}&alternatives=false&steps=false`
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  try {
    const response = await fetch(url, {
      signal,
      redirect: 'error',
      headers: { accept: 'application/json', 'user-agent': options.userAgent },
    })
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined)
      return null
    }
    const json = (await response.json()) as {
      code?: string
      routes?: {
        distance?: number
        duration?: number
        geometry?: { coordinates?: [number, number][] }
      }[]
    }
    if (json?.code !== 'Ok') return null
    const leg = json.routes?.[0]
    const meters = Number(leg?.distance)
    const seconds = Number(leg?.duration)
    if (!Number.isFinite(meters) || !Number.isFinite(seconds) || meters <= 0 || seconds <= 0)
      return null
    return { meters, seconds, coordinates: leg?.geometry?.coordinates ?? [] }
  } catch {
    return null
  }
}
