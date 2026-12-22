// El trayecto en el mapa del asesor "¿Cuál te conviene?" (bicicletas y monopatines eléctricos): dos
// puntos → kilómetros por día y subidas, que es lo que el asesor pregunta y casi nadie sabe de memoria.
//
// Sobre servicios abiertos y gratuitos con datos de OpenStreetMap: la ruta y la altura las da BRouter
// (perfil de bicicleta), el respaldo sin altura es OSRM de FOSSGIS y el buscador es Photon. Lo único
// que sale de ahí son las esquinas, que Photon no conoce: ésas las resuelve Google.
// Los llama el servidor (server/utils/trayecto.ts); acá está sólo la cuenta, sin red.
import { parseRentalReferencePoint } from './rentalDistance'
import { haversineKm, type LatLng } from './nearbyRates'

export type TrayectoTerreno = 'llano' | 'algunas' | 'muchas'

export const TRAYECTO_TERRENO_LABEL: Readonly<Record<TrayectoTerreno, string>> = Object.freeze({
  llano: 'Ninguna',
  algunas: 'Algunas',
  muchas: 'Muchas',
})

/** Un punto elegido: del buscador, o tocado en el mapa. */
export interface TrayectoLugar extends LatLng {
  id: string
  label: string
}

export interface TrayectoSubidas {
  terreno: TrayectoTerreno
  /** Metros que se suben en cada sentido. */
  idaM: number
  vueltaM: number
}

export interface TrayectoResponse {
  ok: boolean
  /** Qué falló, en español y listo para imprimir. `null` cuando salió bien. */
  reason: string | null
  /** Kilómetros de ida, por calles donde se puede ir en bicicleta. */
  km: number | null
  /** `null` cuando la ruta salió del respaldo, que no conoce la altura: no se estima. */
  subidas: TrayectoSubidas | null
  linea: [lat: number, lng: number][]
  attribution: { label: string; url: string }[]
}

export interface TrayectoLugaresResponse {
  items: TrayectoLugar[]
}

/** En línea recta. Más lejos que esto no es un viaje diario en bici, y una ruta larga le cuesta al
 *  servicio donado. */
export const TRAYECTO_MAX_KM = 60
/** Si la calle más cercana está más lejos que esto, el punto cayó en el agua o en el campo. */
export const TRAYECTO_MAX_DESVIO_KM = 0.5
export const TRAYECTO_QUERY_MIN = 3

/**
 * La regla de las subidas, calibrada el 21/12/2026 con 13 trayectos conocidos. La altura es la del
 * terreno cada ~90 m, ruidosa en tramos cortos, así que la pendiente se mide en ventanas de 300 m.
 *
 *   Carrasco–Malvín           0,4 m/km, nada a 4 %           → ninguna
 *   Colón–La Paz              1,8 m/km, nada a 4 %           → ninguna
 *   Pocitos–Ciudad Vieja      4,1 m/km, 400 m a 4 %          → algunas
 *   Parque Rodó–Tres Cruces  10,5 m/km, 250 m a 4 %          → algunas
 *   Cerro: playa–Fortaleza   22,1 m/km, 850 m a 6 % o más    → muchas
 */
export const TRAYECTO_SUBIDAS = {
  ventanaM: 300,
  /** Por debajo de las dos cosas es llano. */
  llanoMaxMPorKm: 2.5,
  llanoMaxTramoM: 100,
  pendiente: 4,
  /** Con cualquiera de las dos son muchas. */
  muchasMinMPorKm: 12,
  muchasMinTramoM: 500,
  pendienteFuerte: 6,
} as const

export const TRAYECTO_REGLA =
  `Si marcás tu trayecto en el mapa, los kilómetros son por calles donde se puede ir en bicicleta y ` +
  `las subidas salen de la altura del terreno. «Ninguna» es subir menos de ` +
  `${TRAYECTO_SUBIDAS.llanoMaxMPorKm.toLocaleString('es-UY')} m por kilómetro sin cuestas de ` +
  `${TRAYECTO_SUBIDAS.pendiente} %; «Muchas», ${TRAYECTO_SUBIDAS.muchasMinMPorKm} m por kilómetro o ` +
  `más, o cuestas de ${TRAYECTO_SUBIDAS.pendienteFuerte} % que suman medio kilómetro. Es una ` +
  `estimación: podés corregirla a mano.`

/** Un punto de la ruta como lo da GeoJSON: longitud, latitud y, si se conoce, altura. */
export type TrayectoCoord = readonly [lng: number, lat: number, alt?: number]

const PASO_M = 50

/** La altura cada 50 m de recorrido, o `null` si la ruta casi no la trae. */
function perfil(coords: readonly TrayectoCoord[]): number[] | null {
  const known = coords.filter(c => Number.isFinite(c[2]))
  if (coords.length < 2 || known.length < coords.length * 0.8) return null
  // Un punto suelto sin altura toma la del anterior (los del principio, la primera conocida).
  let last = known[0]![2]!
  const alt = coords.map(c => (last = Number.isFinite(c[2]) ? c[2]! : last))
  const at = [0]
  for (let i = 1; i < coords.length; i++) {
    const [aLng, aLat] = coords[i - 1]!
    const [bLng, bLat] = coords[i]!
    at.push(at[i - 1]! + haversineKm({ lat: aLat, lng: aLng }, { lat: bLat, lng: bLng }) * 1000)
  }
  const total = at[at.length - 1]!
  const out: number[] = []
  let k = 0
  for (let x = 0; x <= total; x += PASO_M) {
    while (k < at.length - 2 && at[k + 1]! < x) k++
    const span = at[k + 1]! - at[k]!
    const t = span > 0 ? Math.min(1, (x - at[k]!) / span) : 0
    out.push(alt[k]! + (alt[k + 1]! - alt[k]!) * t)
  }
  return out
}

/**
 * Las subidas de un trayecto de ida y vuelta. Lo que se baja a la ida se sube a la vuelta, así que
 * cuentan los dos sentidos: quien va cuesta abajo al trabajo vuelve cuesta arriba.
 */
export function trayectoSubidas(
  coords: readonly TrayectoCoord[],
  metros: number,
  subidaIdaM: number,
  desnivelM: number
): TrayectoSubidas | null {
  const alturas = perfil(coords)
  if (!alturas || !(metros > 0) || !Number.isFinite(subidaIdaM) || !Number.isFinite(desnivelM))
    return null
  const idaM = Math.max(0, Math.round(subidaIdaM))
  const vueltaM = Math.max(0, Math.round(subidaIdaM - desnivelM))
  const mPorKm = (idaM + vueltaM) / ((2 * metros) / 1000)

  const rule = TRAYECTO_SUBIDAS
  const pasos = rule.ventanaM / PASO_M
  let tramo = 0
  let tramoFuerte = 0
  for (let i = 0; i + pasos < alturas.length; i++) {
    const pendiente = (Math.abs(alturas[i + pasos]! - alturas[i]!) / rule.ventanaM) * 100
    if (pendiente >= rule.pendiente) tramo += PASO_M
    if (pendiente >= rule.pendienteFuerte) tramoFuerte += PASO_M
  }
  const terreno: TrayectoTerreno =
    mPorKm >= rule.muchasMinMPorKm || tramoFuerte >= rule.muchasMinTramoM
      ? 'muchas'
      : mPorKm < rule.llanoMaxMPorKm && tramo < rule.llanoMaxTramoM
        ? 'llano'
        : 'algunas'
  return { terreno, idaM, vueltaM }
}

/** Los kilómetros por día que entran en el control del asesor; `tope` si la ruta lo supera. */
export function trayectoKmDia(
  kmIda: number,
  idaYVuelta: boolean,
  limits: { min: number; max: number }
): { kmDia: number; tope: boolean } {
  const total = Math.round(kmIda * (idaYVuelta ? 2 : 1))
  return {
    kmDia: Math.min(limits.max, Math.max(limits.min, total)),
    tope: total > limits.max,
  }
}

/** `"-34.90580,-56.18940"` → el punto, sólo si cae en Uruguay. */
export function parseTrayectoPunto(value: unknown): LatLng | null {
  if (typeof value !== 'string') return null
  const parts = value.split(',')
  return parts.length === 2
    ? parseRentalReferencePoint({ refLat: parts[0], refLng: parts[1] })
    : null
}

export const trayectoPuntoParam = (point: LatLng): string =>
  `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`

/** «18 de Julio y Ejido», «Rivera esq. Soca», «Rivera & Soca»: Photon no resuelve cruces de calles. */
export const trayectoEsEsquina = (text: string): boolean =>
  /\S\s+(?:y|e|esq\.?|esquina)\s+\S{2}|\S\s*&\s*\S/i.test(text)

/** Lo que devolvió Google, con los cruces («Rivera & Soca») antes que los comercios de la esquina. */
export function trayectoLugaresDeGoogle(
  items: readonly (LatLng & { label: string })[],
  limit = 5
): TrayectoLugar[] {
  const cruce = (label: string) => (label.includes('&') ? 0 : 1)
  return items
    .map(({ label, lat, lng }) => ({ id: `g${trayectoPuntoParam({ lat, lng })}`, label, lat, lng }))
    .filter((item, i, all) => all.findIndex(other => other.label === item.label) === i)
    .sort((a, b) => cruce(a.label) - cruce(b.label))
    .slice(0, limit)
}

interface PhotonFeature {
  properties?: Record<string, unknown>
  geometry?: { coordinates?: unknown }
}

/** Un resultado de Photon como "Nombre, calle y número, barrio, ciudad", sólo si es de Uruguay. */
export function trayectoLugar(feature: unknown): TrayectoLugar | null {
  const { properties: p, geometry } = (feature ?? {}) as PhotonFeature
  const coordinates = geometry?.coordinates
  if (!p || p.countrycode !== 'UY' || !Array.isArray(coordinates)) return null
  const point = parseRentalReferencePoint({ refLat: coordinates[1], refLng: coordinates[0] })
  if (!point) return null
  const text = (key: string) => {
    const value = p[key]
    return typeof value === 'string' ? value.trim().slice(0, 100) : ''
  }
  const street = [text('street'), text('housenumber')].filter(Boolean).join(' ')
  const parts: string[] = []
  for (const part of [text('name'), street, text('district'), text('city') || text('state')])
    if (part && !parts.includes(part)) parts.push(part)
  if (!parts.length) return null
  return { id: `${text('osm_type')}${String(p.osm_id ?? '')}`, label: parts.join(', '), ...point }
}

/** Sin repetidos por texto: OSM tiene el mismo shopping como local, edificio y estacionamiento. */
export function trayectoLugares(raw: unknown, limit = 5): TrayectoLugar[] {
  const features = (raw as { features?: unknown } | null)?.features
  if (!Array.isArray(features)) return []
  const out: TrayectoLugar[] = []
  for (const feature of features) {
    const item = trayectoLugar(feature)
    if (item && !out.some(seen => seen.label === item.label)) out.push(item)
    if (out.length === limit) break
  }
  return out
}
