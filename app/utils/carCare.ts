// Campañas de retiro y service por modelo (`carcares`, currency-autos-care). El documento se revalida
// campo por campo al leerlo: es lo que se publica en la ficha y en la página del modelo.
import { formatCarUyu } from './carOwnership'
import { formatCarUsd } from './cars'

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
  /** Null si el registro no trae una batería que cierre con la autonomía. */
  minKwh: number | null
  maxKwh: number | null
  minKm: number
  maxKm: number
  versions: number
}

export interface PublicCarOfficialStep {
  km: number
  minUsd: number
  maxUsd: number
}

/** La lista de service del representante (Peugeot, Opel, BYD): dólares con IVA, por kilometraje. */
export interface PublicCarOfficial {
  brand: string
  url: string
  readAt: string
  /** Combustión e híbridos; vacío si el modelo sólo tiene eléctricas en la lista. */
  steps: PublicCarOfficialStep[]
  electricSteps: PublicCarOfficialStep[] | null
  /** Más viejo que esto, la lista es de otra generación. */
  fromYear: number | null
}

export interface PublicCarCare {
  marketSlug: string
  /** Service estándar en un taller independiente, cada 10.000 km. */
  service: PublicCarService | null
  belt: PublicCarService | null
  /** Homologación de las versiones eléctricas 0 km del modelo (registro de URSEA). */
  electric: PublicCarElectric | null
  official: PublicCarOfficial | null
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

/** Las tres páginas de donde puede venir una lista oficial, cada una con su marca. */
export const CAR_OFFICIAL_SOURCES: Readonly<Record<string, string>> = {
  Peugeot: 'https://mantenimientopeugeot.com.uy/',
  Opel: 'https://mantenimientoopel.com.uy/',
  BYD: 'http://mantenimiento.byd.com.uy/',
}

function officialStepsOf(value: unknown): PublicCarOfficialStep[] | null {
  if (!Array.isArray(value) || value.length > 40) return null
  const steps: PublicCarOfficialStep[] = []
  for (const item of value) {
    const row = (item ?? {}) as Record<string, unknown>
    const [km, minUsd, maxUsd] = [count(row.km), count(row.minUsd), count(row.maxUsd)]
    if (!km || !minUsd || !maxUsd || !Number.isInteger(km) || km < 10_000 || km > 200_000)
      return null
    if (minUsd < 50 || maxUsd > 3_000 || minUsd > maxUsd) return null
    if (steps.length && steps[steps.length - 1]!.km >= km) return null
    steps.push({ km, minUsd, maxUsd })
  }
  return steps
}

function officialOf(value: unknown, now: Date): PublicCarOfficial | null {
  const row = (value ?? {}) as Record<string, unknown>
  const brand = text(row.brand, 40)
  const url = text(row.url, 120)
  const readAt = text(row.readAt, 40)
  if (!brand || !url || !readAt || CAR_OFFICIAL_SOURCES[brand] !== url) return null
  if (row.currency !== 'USD' || row.ivaIncluded !== true) return null
  if (!(now.getTime() - Date.parse(readAt) < SERVICE_MAX_AGE_DAYS * 86_400_000)) return null
  const steps = officialStepsOf(row.steps)
  const electricSteps = row.electricSteps == null ? null : officialStepsOf(row.electricSteps)
  if (!steps || (row.electricSteps != null && !electricSteps)) return null
  if (!steps.length && !electricSteps?.length) return null
  const fromYear = count(row.fromYear)
  return { brand, url, readAt, steps, electricSteps, fromYear }
}

/**
 * El próximo service de la lista oficial para ese auto. Pasado el último kilometraje de la lista (100.000
 * en casi todas), el ciclo vuelve a empezar: el de 110.000 es el de 10.000. Un eléctrico sólo usa la
 * lista de las eléctricas y uno a combustión sólo la otra.
 */
export function carOfficialNext(
  official: PublicCarOfficial | null | undefined,
  car: { km: number | null; year: number; electric: boolean }
): { atKm: number; inKm: number; step: PublicCarOfficialStep; cycleKm: number } | null {
  const steps = car.electric ? official?.electricSteps : official?.steps
  if (!official || !steps?.length || car.km === null || car.km < 0) return null
  if (official.fromYear && car.year < official.fromYear) return null
  const cycleKm = steps[steps.length - 1]!.km
  let base = Math.floor(car.km / cycleKm) * cycleKm
  let step = steps.find(item => item.km > car.km! - base)
  if (!step) {
    base += cycleKm
    step = steps[0]!
  }
  return { atKm: base + step.km, inKm: base + step.km - car.km, step, cycleKm }
}

/**
 * «US$ 281» y «≈ $ 11.500», o el rango entre las versiones del modelo; los pesos, redondeados a cien.
 * Van separados para que en el celular los pesos bajen a su renglón.
 */
export function carOfficialPrice(
  step: PublicCarOfficialStep,
  usdUyu: number
): { usd: string; uyu: string | null } {
  const single = step.minUsd === step.maxUsd
  const usd = single
    ? formatCarUsd(step.minUsd)
    : `${formatCarUsd(step.minUsd)} a ${formatCarUsd(step.maxUsd).replace(/^US\$\s/, '')}`
  if (!(usdUyu > 0)) return { usd, uyu: null }
  const pesos = (value: number): string => formatCarUyu(Math.round((value * usdUyu) / 100) * 100)
  const uyu = single
    ? `≈ ${pesos(step.minUsd)}`
    : `≈ ${pesos(step.minUsd)} a ${pesos(step.maxUsd).replace(/^\$\s/, '')}`
  return { usd, uyu }
}

/** «US$ 281 (≈ $ 11.500)». */
export function carOfficialPriceText(step: PublicCarOfficialStep, usdUyu: number): string {
  const { usd, uyu } = carOfficialPrice(step, usdUyu)
  return uyu ? `${usd} (${uyu})` : usd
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
  return minKm && maxKm && versions
    ? { minKwh: maxKwh && minKwh, maxKwh: minKwh && maxKwh, minKm, maxKm, versions }
    : null
}

// Same limits as registeredFor in classes/autos/electric.ts. Care describes today's
// model, not necessarily the generation in a used-car advert.
const electricFrom: Record<string, number> = {
  'mini-cooper-se': 2025,
  'mini-cooper': 2025,
  'mini-countryman': 2025,
  'mini-cooper-countryman': 2025,
  'porsche-macan': 2024,
  'chery-qq': 2026,
  'chery-chery-qq': 2026,
}
const hybrid =
  /hibrid|hybrid|\bphev\b|\bhev\b|\breev\b|e-?power|\bdm-?i\b|\bem-?i\b|\bidd\b|enchufable|plug.?in/
export function matchesElectricGeneration(car: {
  year: number
  marketSlug: string
  title: string
}): boolean {
  return (
    car.year >= (electricFrom[car.marketSlug] ?? 2023) &&
    !['audi-e-tron', 'hyundai-ioniq', 'mercedes-benz-clase-e'].includes(car.marketSlug) &&
    !hybrid.test(car.title.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''))
  )
}

/** «410 a 480 km, batería de 50 a 61 kWh». */
export function carElectricText(electric: PublicCarElectric): string {
  const range = (min: number, max: number): string => (min === max ? `${min}` : `${min} a ${max}`)
  const km = `${range(electric.minKm, electric.maxKm)} km`
  return electric.minKwh && electric.maxKwh
    ? `${km}, batería de ${range(electric.minKwh, electric.maxKwh)} kWh`
    : km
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
  const official = officialOf(doc.official, now)
  return service || belt || electric || official || recalls.length
    ? { marketSlug, service, belt, electric, official, recalls }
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
