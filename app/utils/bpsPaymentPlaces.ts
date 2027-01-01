// Los locales de pago descentralizado del BPS, leídos de sus dos listas oficiales (Montevideo e interior) con
// scripts/oneoff/bps_payment_places.mjs. Las filas viven en server/data/bpsPaymentPlaces.json: el navegador pide
// sólo las del lugar elegido (/api/bps/locales).
//
// Módulo PURO (sin Vue/Nuxt, imports relativos) para que vitest lo cargue en Node.
import { foldText } from './countedOptions'
import { multiFilterParts } from './multiFilter'

/** La página oficial que enlaza las dos listas. */
export const BPS_PLACES_URL = 'https://www.bps.gub.uy/9542/locales-de-pago.html'

export interface BpsPaymentPlace {
  department: string
  /** Barrio en Montevideo, localidad en el interior. */
  area: string
  network: string
  address: string
}
export interface BpsPlacesDocument {
  /** Fecha que el BPS le puso a la lista, YYYY-MM-DD. */
  listedOn: string
  places: readonly BpsPaymentPlace[]
}
export interface BpsDepartmentPlaces {
  department: string
  total: number
  areas: { area: string; total: number }[]
}
export interface BpsPlacesResponse {
  listedOn: string
  source: string
  total: number
  departments: BpsDepartmentPlaces[]
  /** Los locales de los lugares pedidos; sin pedir ninguno, vacío. */
  places: BpsPaymentPlace[]
}

const SEPARATOR = '|'
/** Largo de `lugar`: entran todos los barrios y localidades de la lista elegidos a la vez. */
const MAX_WANTED = 12_000
/** El valor de un barrio o localidad: Cerro Chato está en Durazno y en Treinta y Tres. */
const areaValue = ({ department, area }: { department: string; area: string }) =>
  `${department}${SEPARATOR}${area}`

interface BpsPlacesIndex {
  departments: BpsDepartmentPlaces[]
  byName: Map<string, BpsPaymentPlace[]>
}
const indexes = new WeakMap<BpsPlacesDocument, BpsPlacesIndex>()

/**
 * Los locales por el nombre con que se piden: un departamento («rocha»), un lugar («pando») o los dos
 * («Canelones|Pando»), sin tildes ni mayúsculas. Se arma una vez por lista, así un pedido con miles de nombres
 * no recorre las 1.043 filas por cada uno.
 * El nombre de un departamento es el departamento: Lavalleja es también un barrio de Montevideo.
 */
function indexOf(document: BpsPlacesDocument): BpsPlacesIndex {
  const known = indexes.get(document)
  if (known) return known
  const names = new Set(document.places.map(place => foldText(place.department)))
  const byName = new Map<string, BpsPaymentPlace[]>()
  const add = (name: string, place: BpsPaymentPlace) => {
    const places = byName.get(name)
    if (places) places.push(place)
    else byName.set(name, [place])
  }
  for (const place of document.places) {
    const area = foldText(place.area)
    add(foldText(place.department), place)
    add(foldText(areaValue(place)), place)
    if (!names.has(area)) add(area, place)
  }
  const index = { departments: departmentsOf(document.places), byName }
  indexes.set(document, index)
  return index
}

function departmentsOf(places: readonly BpsPaymentPlace[]): BpsDepartmentPlaces[] {
  const departments = new Map<string, Map<string, number>>()
  for (const { department, area } of places) {
    const areas = departments.get(department) ?? new Map<string, number>()
    departments.set(department, areas.set(area, (areas.get(area) ?? 0) + 1))
  }
  return [...departments].map(([department, areas]) => ({
    department,
    total: [...areas.values()].reduce((sum, count) => sum + count, 0),
    areas: [...areas].map(([area, total]) => ({ area, total })),
  }))
}

/** `wanted`: el parámetro `lugar` tal como llega, uno o varios. */
export function bpsPlaces(document: BpsPlacesDocument, wanted: unknown): BpsPlacesResponse {
  const { departments, byName } = indexOf(document)
  const names = new Set(multiFilterParts(wanted, MAX_WANTED).map(foldText))
  const found = new Set([...names].flatMap(name => byName.get(name) ?? []))
  return {
    listedOn: document.listedOn,
    source: BPS_PLACES_URL,
    total: document.places.length,
    departments,
    places: document.places.filter(place => found.has(place)),
  }
}

export interface BpsPlaceOption {
  title: string
  value: string
  label: string
}
/** Las opciones del buscador: cada departamento entero y, debajo, sus barrios o localidades. */
export function bpsPlaceOptions(departments: readonly BpsDepartmentPlaces[]): BpsPlaceOption[] {
  return departments.flatMap(({ department, total, areas }) => [
    { title: `Todo ${department} (${total})`, value: department, label: `Todo ${department}` },
    ...areas.map(({ area, total: count }) => {
      const label = `${area}, ${department}`
      return { title: `${label} (${count})`, value: areaValue({ department, area }), label }
    }),
  ])
}

/** Dónde queda, en Google Maps: la lista no trae coordenadas, así que es una búsqueda por su dirección. */
export function bpsPlaceMapUrl({ network, address, area, department }: BpsPaymentPlace): string {
  const text = [`${network} ${address}`, area, department, 'Uruguay'].join(', ')
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(text)}`
}
