// Los departamentos de los avisos de descuentos (/descuentos-con-tarjeta-uruguay): qué elige la
// persona («sólo Montevideo y Canelones») y en qué departamento cae cada local del catálogo.
// Pura: la usan la tarea `bankos:alerts`, la API de preferencias y el diálogo.
import { DEPARTMENT_BOXES } from './uruguayBounds'
import { departmentOfAddress, metersBetween } from './discountCatalog'
import { expandGeoBox, inGeoBox } from './mapFit'

/** Los diecinueve, con su nombre canónico (tildes incluidas), en orden alfabético. */
export const UY_DEPARTMENT_NAMES: readonly string[] = Object.freeze(Object.keys(DEPARTMENT_BOXES))

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const BY_FOLD = new Map(UY_DEPARTMENT_NAMES.map(name => [fold(name), name]))

/** «san jose», «San José», «SAN JOSÉ» → «San José»; cualquier otra cosa → null. */
export function canonicalDepartment(value: unknown): string | null {
  if (typeof value !== 'string') return null
  return BY_FOLD.get(fold(value)) ?? null
}

/**
 * La lista de departamentos de una preferencia: sólo los diecinueve, sin repetir, en el orden
 * canónico. Vacía = todo Uruguay (lo que tiene toda cuenta que nunca eligió nada).
 */
export function sanitizeAlertDepartments(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const chosen = new Set(value.map(canonicalDepartment).filter((d): d is string => !!d))
  return UY_DEPARTMENT_NAMES.filter(name => chosen.has(name))
}

/**
 * `alertDepartments` de un PUT: undefined si no vino, null si no es una lista (se rechaza), si no la
 * lista saneada (nombres desconocidos fuera, escritura y orden canónicos).
 */
export function readAlertDepartments(value: unknown): string[] | undefined | null {
  if (value === undefined) return undefined
  if (!Array.isArray(value) || value.length > 50) return null
  return sanitizeAlertDepartments(value)
}

/** Capital de cada departamento, [longitud, latitud] (la misma tabla que `classes/bankosbrands`). */
const CAPITALS: Readonly<Record<string, [number, number]>> = {
  Artigas: [-56.4667, -30.4],
  Canelones: [-56.2778, -34.5228],
  'Cerro Largo': [-54.1833, -32.3667],
  Colonia: [-57.8398, -34.4626],
  Durazno: [-56.5236, -33.3806],
  Flores: [-56.9, -33.5167],
  Florida: [-56.2142, -34.0956],
  Lavalleja: [-55.2333, -34.3667],
  Maldonado: [-54.95, -34.9],
  Montevideo: [-56.1913, -34.9058],
  Paysandú: [-58.0756, -32.3214],
  'Río Negro': [-58.3, -33.1167],
  Rivera: [-55.5508, -30.9053],
  Rocha: [-54.3333, -34.4833],
  Salto: [-57.9667, -31.3833],
  'San José': [-56.7136, -34.3375],
  Soriano: [-58.0305, -33.2524],
  Tacuarembó: [-55.9833, -31.7333],
  'Treinta y Tres': [-54.3833, -33.2333],
}

/** El mismo aire que usa el encuadre del mapa: una coordenada sobre la rambla sigue contando. */
const BOX_MARGIN = 0.02
const BOXES = Object.entries(DEPARTMENT_BOXES).map(
  ([name, box]) => [name, expandGeoBox(box, BOX_MARGIN)] as const
)

/**
 * El departamento APROXIMADO de una coordenada: entre los departamentos cuya caja la contiene, el
 * de la capital más cercana. Fuera de toda caja (otro país, el mar) → null.
 *
 * Es una aproximación: no hay polígonos de departamentos en el app. Las cajas descartan lo
 * imposible (Ciudad de la Costa queda fuera de la caja de Montevideo aunque su capital esté más
 * cerca) y la capital decide donde las cajas se pisan, así que un local en el borde de dos
 * departamentos vecinos puede caer del lado equivocado (Las Piedras sale «Montevideo»).
 */
export function departmentOfPoint(lng: number, lat: number): string | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null
  let best: string | null = null
  let bestMeters = Infinity
  for (const [name, box] of BOXES) {
    if (!inGeoBox(lat, lng, box)) continue
    const meters = metersBetween([lng, lat], CAPITALS[name]!)
    if (meters < bestMeters) {
      bestMeters = meters
      best = name
    }
  }
  return best
}

export interface LocatedPlace {
  address?: string | null
  location?: { coordinates?: unknown } | null
}

/**
 * El departamento de un local del catálogo: primero el que escribe su dirección («…, Departamento
 * de Maldonado», como llegan los de Tengui), si no el de su coordenada. null = no se sabe.
 */
export function departmentOfLocation(place: LocatedPlace | null | undefined): string | null {
  const byAddress = canonicalDepartment(departmentOfAddress(place?.address))
  if (byAddress) return byAddress
  const coords = place?.location?.coordinates
  if (!Array.isArray(coords) || coords.length < 2) return null
  return departmentOfPoint(Number(coords[0]), Number(coords[1]))
}
