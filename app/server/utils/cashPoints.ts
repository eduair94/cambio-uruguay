import { metersBetween } from '../../utils/discountCatalog'
import { expandGeoBox } from '../../utils/mapFit'
import { DEPARTMENT_BOXES, URUGUAY_FIT_MARGIN } from '../../utils/uruguayBounds'

export interface CashPoint {
  network: string
  label: string
  id: string
  name: string
  address: string
  locality: string
  dept: string
  phone: string
  hours: string
  lat: number
  lng: number
}

const num = (v: string): number =>
  parseFloat(
    String(v ?? '')
      .trim()
      .replace(',', '.')
  )
const cell = (v: string): string => String(v ?? '').trim()

// BCU open-data CSV (semicolon-delimited), positionally consistent across institutions:
// 0 instCode;1 tipo;2 puntoCode;3 Nombre;4 Lat;5 Lng;6 Direccion;7 Barrio/Localidad;8 Depto;9 Pais;10 Telefonos;11 Horario;...
export function parseBcuCsv(text: string, network: string, label: string): CashPoint[] {
  const out: CashPoint[] = []
  const lines = String(text || '').split(/\r?\n/)
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]
    if (!line || !line.trim()) continue
    const c = line.split(';')
    if (c.length < 8) continue
    const lat = num(c[4])
    const lng = num(c[5])
    if (!isFinite(lat) || !isFinite(lng) || lat === 0 || lng === 0) continue
    if (lat < -35.5 || lat > -29.5 || lng < -59 || lng > -52.5) continue // Uruguay bbox
    out.push({
      network,
      label,
      id: `${network}-${cell(c[2]) || String(i)}`,
      name: cell(c[3]),
      address: cell(c[6]),
      locality: cell(c[7]),
      dept: cell(c[8]),
      phone: cell(c[10]),
      hours: cell(c[11]),
      lat,
      lng,
    })
  }
  return out
}

/** The BCU's department codes. */
const DEPARTMENT_OF_CODE: Readonly<Record<string, string>> = {
  AR: 'Artigas',
  CA: 'Canelones',
  CL: 'Cerro Largo',
  CO: 'Colonia',
  DU: 'Durazno',
  FD: 'Florida',
  FS: 'Flores',
  LA: 'Lavalleja',
  MA: 'Maldonado',
  MO: 'Montevideo',
  PA: 'Paysandú',
  RN: 'Río Negro',
  RO: 'Rocha',
  RV: 'Rivera',
  SA: 'Salto',
  SJ: 'San José',
  SO: 'Soriano',
  TA: 'Tacuarembó',
  TT: 'Treinta y Tres',
}

/** Two outlets of one town are never farther apart than this. */
const SAME_TOWN_METERS = 15_000

const inDeclaredDepartment = ({ dept, lat, lng }: CashPoint): boolean => {
  const box = DEPARTMENT_BOXES[DEPARTMENT_OF_CODE[dept] ?? '']
  if (!box) return true
  const [south, west, north, east] = expandGeoBox(box, URUGUAY_FIT_MARGIN)
  return lat >= south && lat <= north && lng >= west && lng <= east
}

const townOf = ({ locality }: CashPoint): string =>
  locality
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toUpperCase()
    .replace(/^.*\s-\s*|^-\s*/, '')
    .replace(/^CIUDAD DE /, '')
    .trim()

/**
 * The outlets whose pin can be believed.
 *
 * The institutions type the coordinates by hand and some belong to another branch: measured on
 * 2026-12-28, 32 of 1,089 pins were outside the department of their own row (the Gales outlet of
 * Chuy was drawn in Rivera, 365 km away, and so was "the nearest" to anyone there). A wrong pin is
 * worse than none, so the row leaves the map; unless another outlet of the same town stands next to
 * it, because then the mistake is in the department code and the pin is right.
 */
export function dropMisplaced(points: readonly CashPoint[]): CashPoint[] {
  const placed = points.filter(inDeclaredDepartment)
  const trusted = new Set(placed)
  return points.filter(
    point =>
      trusted.has(point) ||
      placed.some(
        other =>
          townOf(other) === townOf(point) &&
          metersBetween([other.lng, other.lat], [point.lng, point.lat]) <= SAME_TOWN_METERS
      )
  )
}
