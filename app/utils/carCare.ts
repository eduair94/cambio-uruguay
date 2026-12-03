// Campañas de retiro y service por modelo (`carcares`, currency-autos-care). El documento se revalida
// campo por campo al leerlo: es lo que se publica en la ficha y en la página del modelo.

export interface PublicCarRecall {
  title: string
  url: string
  publishedAt: string | null
  failure: string | null
  defect: string | null
  units: number | null
  yearFrom: number | null
  yearTo: number | null
}

export interface PublicCarService {
  minUyu: number
  maxUyu: number
  url: string
  shop: string
  readAt: string
}

export interface PublicCarElectric {
  minKwh: number
  maxKwh: number
  minKm: number
  maxKm: number
  versions: number
}

export interface PublicCarCare {
  marketSlug: string
  /** Service estándar en un taller independiente, cada 10.000 km. */
  service: PublicCarService | null
  belt: PublicCarService | null
  /** Homologación de las versiones eléctricas 0 km del modelo (registro de URSEA). */
  electric: PublicCarElectric | null
  recalls: PublicCarRecall[]
}

export const CAR_SERVICE_EVERY_KM = 10_000
/** Un precio que nadie volvió a leer en dos meses deja de mostrarse. */
const SERVICE_MAX_AGE_DAYS = 60

const text = (value: unknown, max: number): string | null =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null
const count = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null

function serviceOf(value: unknown, now: Date): PublicCarService | null {
  const row = (value ?? {}) as Record<string, unknown>
  const minUyu = count(row.minUyu)
  const maxUyu = count(row.maxUyu)
  const url = text(row.url, 300)
  const readAt = text(row.readAt, 40)
  if (!minUyu || !maxUyu || !readAt || !url || !/^https:\/\/(?:www\.)?multicenter\.uy\//.test(url))
    return null
  const age = now.getTime() - Date.parse(readAt)
  if (!(age < SERVICE_MAX_AGE_DAYS * 86_400_000)) return null
  return { minUyu, maxUyu, url, shop: text(row.shop, 60) ?? 'Multicenter', readAt }
}

function electricOf(value: unknown): PublicCarElectric | null {
  const row = (value ?? {}) as Record<string, unknown>
  const [minKwh, maxKwh, minKm, maxKm, versions] = [
    count(row.minKwh),
    count(row.maxKwh),
    count(row.minKm),
    count(row.maxKm),
    count(row.versions),
  ]
  return minKwh && maxKwh && minKm && maxKm && versions
    ? { minKwh, maxKwh, minKm, maxKm, versions }
    : null
}

/** «410 a 480 km, batería de 50 a 61 kWh». */
export function carElectricText(electric: PublicCarElectric): string {
  const range = (min: number, max: number): string => (min === max ? `${min}` : `${min} a ${max}`)
  return `${range(electric.minKm, electric.maxKm)} km, batería de ${range(electric.minKwh, electric.maxKwh)} kWh`
}

function recallOf(value: unknown): PublicCarRecall | null {
  const row = (value ?? {}) as Record<string, unknown>
  const title = text(row.title, 240)
  const url = text(row.url, 300)
  if (!title || !url || !/^https:\/\/www\.gub\.uy\/ministerio-economia-finanzas\//.test(url))
    return null
  return {
    title,
    url,
    publishedAt: text(row.publishedAt, 10),
    failure: text(row.failure, 200),
    defect: text(row.defect, 400),
    units: count(row.units),
    yearFrom: count(row.yearFrom),
    yearTo: count(row.yearTo),
  }
}

export function validCarCare(raw: unknown, now = new Date()): PublicCarCare | null {
  const doc = raw as Record<string, unknown> | null
  const marketSlug = text(doc?.marketSlug, 80)
  if (!doc || !marketSlug) return null
  const recalls = (Array.isArray(doc.recalls) ? doc.recalls : [])
    .map(recallOf)
    .filter((item): item is PublicCarRecall => !!item)
  const service = serviceOf(doc.service, now)
  const belt = serviceOf(doc.belt, now)
  const electric = electricOf(doc.electric)
  return service || belt || electric || recalls.length
    ? { marketSlug, service, belt, electric, recalls }
    : null
}

/**
 * Las campañas que pueden alcanzar a un auto de ese año. El aviso del ministerio mezcla año de
 * fabricación y de venta, así que se admite un año de margen; sin años, la campaña puede alcanzarlo.
 */
export const carRecallsFor = (
  care: PublicCarCare | null | undefined,
  year: number
): PublicCarRecall[] =>
  (care?.recalls ?? []).filter(
    recall =>
      recall.yearFrom === null ||
      (year >= recall.yearFrom - 1 && year <= (recall.yearTo ?? recall.yearFrom) + 1)
  )

/** «270 unidades, 2021 a 2022», con lo que la nota diga. */
export function carRecallScope(recall: PublicCarRecall): string {
  const years =
    recall.yearFrom === null
      ? null
      : recall.yearTo && recall.yearTo !== recall.yearFrom
        ? `años ${recall.yearFrom} a ${recall.yearTo}`
        : `año ${recall.yearFrom}`
  const units = recall.units
    ? `${recall.units.toLocaleString('es-UY')} ${recall.units === 1 ? 'unidad' : 'unidades'}`
    : null
  return [units, years].filter(Boolean).join(', ')
}

/** El próximo múltiplo de 10.000 km y cuánto le falta. */
export function carNextService(km: number | null): { atKm: number; inKm: number } | null {
  if (km === null || km <= 0) return null
  const atKm = (Math.floor(km / CAR_SERVICE_EVERY_KM) + 1) * CAR_SERVICE_EVERY_KM
  return { atKm, inKm: atKm - km }
}
