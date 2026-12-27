// Cuánto cuesta TENER cada auto, como lo muestran y filtran el directorio, la ficha, la vista rápida y
// la página de cada modelo. Las cifras de un aviso (`PublicCarListing.ownership`) las precalcula la
// corrida de autos (classes/autos/ownership.ts) con la misma cuenta que `carOwnershipCosts`.
//
// El seguro voluntario arranca apagado: ninguna compañía publica una tarifa por modelo y lo que hay es
// un rango por precio del auto, leído de los avisos que lo declaran. Cada persona lo suma si quiere.
import type {
  PublicCarCostBase,
  PublicCarCover,
  PublicCarFuel,
  PublicCarInsuranceBand,
  PublicCarInsuranceFactor,
  PublicCarInsuranceFuel,
  PublicCarInsuranceZone,
  PublicCarMarketSnapshot,
  PublicCarMonthlyKey,
  PublicCarOwnership,
  PublicCarPatente,
  PublicCarPatenteBasis,
} from './carsPublic'

export const CAR_COST_KM = [8_000, 12_000, 20_000] as const
export type CarCostKm = (typeof CAR_COST_KM)[number]
export const CAR_COST_DEFAULT_KM: CarCostKm = 12_000
export const CAR_COST_COVERS: readonly PublicCarCover[] = ['soa', 'terceros', 'total']
export const CAR_COST_COVER_LABELS: Record<PublicCarCover, string> = {
  soa: 'Sólo el SOA',
  terceros: 'Terceros o triple',
  total: 'Todo riesgo',
}
/** Qué cubre cada una, en una línea. */
export const CAR_COST_COVER_HINTS: Record<PublicCarCover, string> = {
  soa: 'Cubre lesiones a personas. No cubre los autos ni el robo.',
  terceros: 'Daños que le hagas a otros. El triple suma hurto e incendio del tuyo.',
  total: 'También los daños de tu auto, con deducible. Entre compañías varía hasta el doble.',
}
/** Los escalones de «Costo por mes» y «Patente por año», en pesos. */
export const CAR_COST_MONTH_STEPS = [10_000, 12_000, 14_000, 16_000, 20_000, 25_000] as const
/** El cero es un tramo de verdad: hasta 1975 no se paga (/guias/autos-que-no-pagan-patente-uruguay). */
export const CAR_PATENTE_STEPS = [0, 15_000, 22_000, 30_000, 45_000, 70_000] as const

/** Con qué kilómetros y qué cobertura mira los costos una persona. */
export interface CarCostPreference {
  km: CarCostKm
  cover: PublicCarCover
}
export const CAR_COST_DEFAULT: CarCostPreference = Object.freeze({
  km: CAR_COST_DEFAULT_KM,
  cover: 'soa',
})

export const carMonthlyKey = (preference: CarCostPreference): PublicCarMonthlyKey =>
  `${preference.cover}${(preference.km / 1_000) as 8 | 12 | 20}`

export const carMonthlyCost = (
  ownership: PublicCarOwnership | null | undefined,
  preference: CarCostPreference = CAR_COST_DEFAULT
): number | null => ownership?.monthly?.[carMonthlyKey(preference)] ?? null

const grouped = (value: number): string =>
  Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')
export const formatCarUyu = (value: number): string => `$ ${grouped(value)}`
/** El tope de patente, como chip y como opción del filtro. */
export const carPatenteCapName = (value: number): string =>
  value === 0 ? 'No paga patente' : `Patente hasta ${formatCarUyu(value)}`

/** Las patentes que salen de una fórmula y no de lo que declaran los avisos. */
const ESTIMATED_BASES: ReadonlySet<PublicCarPatenteBasis> = new Set(['model', 'price', 'new'])
/** «≈» en todo lo que no declaran los avisos de ese modelo y año: el signo del consumo estimado. */
export const formatCarPatente = (patente: PublicCarPatente): string =>
  `${ESTIMATED_BASES.has(patente.basis) ? '≈ ' : ''}${formatCarUyu(patente.annualUyu)}`

/** De dónde sale la patente, en pocas palabras, para la tarjeta. */
export function carPatenteShortSource(patente: PublicCarPatente): string {
  if (patente.basis === 'advert') return 'según el aviso'
  if (patente.basis === 'model_year') return `según ${patente.adverts} avisos`
  if (patente.basis === 'model') return 'estimada por el modelo'
  if (patente.basis === 'band') return 'monto fijo por año'
  if (patente.basis === 'new') return 'estimada, regla de un 0 km'
  return 'estimada por su precio'
}

/** Lo mismo, entero, para la ficha. */
export function carPatenteSource(patente: PublicCarPatente): string {
  if (patente.basis === 'advert') return 'La declara este aviso, antes de bonificaciones'
  if (patente.basis === 'model_year')
    return `Mediana de lo que declaran ${patente.adverts} avisos del mismo modelo y año, de ${patente.sellers} ${patente.sellers === 1 ? 'vendedor' : 'vendedores'}; antes de bonificaciones`
  if (patente.basis === 'model')
    return `Estimada: la fórmula del SUCIVE sobre el precio pedido, corregida con ${patente.adverts} avisos del modelo de años cercanos`
  if (patente.basis === 'band')
    return 'Monto fijo del SUCIVE 2026 para los modelos 1991 o anteriores'
  if (patente.basis === 'new')
    return 'Estimada con la regla del SUCIVE 2027 para un 0 km: 5 % del precio sin IVA; en un eléctrico, de 3 a 5 % según su valor'
  return 'Estimada: la fórmula del SUCIVE sobre el precio pedido, corregida con lo que declaran los avisos'
}

/** El nombre de una cobertura voluntaria en medio de una frase: «con terceros o triple». */
export const carCoverName = (cover: Exclude<PublicCarCover, 'soa'>): string =>
  CAR_COST_COVER_LABELS[cover].toLowerCase()

/** El texto que acompaña al costo mensual: qué incluye de seguro. */
export const carCoverNote = (cover: PublicCarCover): string =>
  cover === 'soa' ? 'sin seguro voluntario' : `con ${carCoverName(cover)}, orientativo`

/** Cuánto más declaran los avisos que la fórmula sobre el precio, si el snapshot no lo trae. */
export const CAR_PATENTE_DEFAULT_FACTOR = 1.14

/**
 * La patente de un auto que no tiene fila en el catálogo (el tasador): lo que declaran los avisos de ese
 * modelo y año si los hay; si no, null y la cuenta usa la fórmula corregida.
 */
export function carPatenteFromMarket(
  market: Pick<PublicCarMarketSnapshot, 'patentes'> | null,
  year: number,
  electric: boolean
): PublicCarPatente | null {
  const row = market?.patentes?.find(item => item.year === year && item.electric === electric)
  return row
    ? {
        annualUyu: row.medianUyu,
        basis: 'model_year',
        adverts: row.adverts,
        sellers: row.sellers,
      }
    : null
}

/** Los 19 departamentos, como los escribe el catálogo. */
export const CAR_DEPARTMENTS: readonly string[] = [
  'Artigas',
  'Canelones',
  'Cerro Largo',
  'Colonia',
  'Durazno',
  'Flores',
  'Florida',
  'Lavalleja',
  'Maldonado',
  'Montevideo',
  'Paysandú',
  'Río Negro',
  'Rivera',
  'Rocha',
  'Salto',
  'San José',
  'Soriano',
  'Tacuarembó',
  'Treinta y Tres',
]

/** Las zonas del BSE, en el orden en que se ofrecen. */
export const CAR_INSURANCE_ZONES: readonly PublicCarInsuranceZone[] = [
  'montevideo',
  'canelones',
  'interior',
]
export const CAR_INSURANCE_ZONE_LABELS: Record<PublicCarInsuranceZone, string> = {
  montevideo: 'Montevideo',
  canelones: 'Canelones',
  interior: 'Resto del país',
}

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()

/**
 * La zona del BSE de un departamento: Montevideo, Canelones o el resto del país (Maldonado incluido). Lo que no
 * es un departamento no tiene zona. Espejo de `insuranceZoneOf` (classes/autos/declaredCosts.ts).
 */
export function carInsuranceZoneOf(
  department: string | null | undefined
): PublicCarInsuranceZone | null {
  const name = CAR_DEPARTMENTS.find(item => fold(item) === fold(String(department ?? '')).trim())
  if (!name) return null
  return name === 'Montevideo' ? 'montevideo' : name === 'Canelones' ? 'canelones' : 'interior'
}

type InsuredCar = { priceUsd: number; year: number; department?: string | null }

/**
 * La franja de todo riesgo de un auto, ajustada a su combustible y a la zona de su departamento si hay muestra (los
 * dos factores se multiplican). Sin departamento vale la franja del país. Espejo de `insuranceBandFor`.
 */
export function carInsuranceBand(
  costs: PublicCarCostBase | null | undefined,
  car: InsuredCar,
  fuel: PublicCarFuel | null = null
): PublicCarInsuranceBand | null {
  const from = costs?.insuranceFrom
  if (!costs || (from && (car.year < from.year || car.priceUsd < from.priceUsd))) return null
  const band = costs.insuranceTotal.find(item => item.maxUsd === null || car.priceUsd < item.maxUsd)
  if (!band) return null
  const own = fuel === 'hibrido' || fuel === 'electrico' ? costs.insuranceFuel?.[fuel] : undefined
  const zone = carInsuranceZoneOf(car.department)
  const place = zone ? costs.insuranceZone?.[zone] : undefined
  if (!own && !place) return band
  const factor = (own?.factor ?? 1) * (place?.factor ?? 1)
  const scaled = (value: number): number => Math.round((value * factor) / 100) * 100
  return {
    ...band,
    p25: scaled(band.p25),
    median: scaled(band.median),
    p75: scaled(band.p75),
    ...(own && { fuel: own }),
    ...(zone && place && { zone: { zone, ...place } }),
  }
}

/** «18 avisos uruguayos de híbridos, de 8 vendedores, declaran más o menos lo mismo». */
const carInsuranceFactorClaim = (own: PublicCarInsuranceFactor, whose: string): string => {
  const gap = Math.round(Math.abs(own.factor - 1) * 100)
  return `${own.adverts} avisos uruguayos ${whose}, de ${own.sellers} vendedores, declaran ${
    gap ? `${gap} % ${own.factor > 1 ? 'más' : 'menos'}` : 'más o menos lo mismo'
  }`
}

export const carInsuranceFuelClaim = (
  own: PublicCarInsuranceFuel,
  fuel: 'hibrido' | 'electrico'
): string => carInsuranceFactorClaim(own, `de ${fuel === 'electrico' ? 'eléctricos' : 'híbridos'}`)

/** «En Canelones, 79 avisos uruguayos de la zona, de 24 vendedores, declaran más o menos lo mismo que el promedio del país.» */
export const carInsuranceZoneClaim = (
  own: PublicCarInsuranceFactor,
  zone: PublicCarInsuranceZone
): string =>
  `${zone === 'interior' ? 'En el resto del país' : `En ${CAR_INSURANCE_ZONE_LABELS[zone]}`}, ${carInsuranceFactorClaim(own, 'de la zona')} que el promedio del país.`

/** Lo mismo como frase suelta, para un auto; null si su combustible no tiene muestra. */
export function carInsuranceFuelNote(
  band: PublicCarInsuranceBand | null | undefined,
  fuel: PublicCarFuel
): string | null {
  return band?.fuel && (fuel === 'hibrido' || fuel === 'electrico')
    ? `${carInsuranceFuelClaim(band.fuel, fuel)} que uno a nafta de este precio.`
    : null
}

const BASES: readonly PublicCarPatenteBasis[] = [
  'advert',
  'model_year',
  'model',
  'price',
  'band',
  'new',
]
const amount = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null

/** La fila de la base, rearmada campo por campo: lo que no se reconoce no cruza. */
export function carOwnershipRow(value: unknown): PublicCarOwnership | null {
  const row = value as { patente?: Record<string, unknown>; monthly?: Record<string, unknown> }
  const annualUyu = amount(row?.patente?.annualUyu)
  const basis = BASES.find(item => item === row?.patente?.basis)
  if (annualUyu === null || !basis) return null
  let monthly: PublicCarOwnership['monthly'] = null
  for (const cover of CAR_COST_COVERS)
    for (const km of CAR_COST_KM) {
      const key = carMonthlyKey({ cover, km })
      const figure = amount(row.monthly?.[key])
      if (figure !== null) monthly = { ...monthly, [key]: figure }
    }
  return {
    patente: {
      annualUyu,
      basis,
      adverts: amount(row.patente?.adverts),
      sellers: amount(row.patente?.sellers),
    },
    monthly,
  }
}

// ---------------------------------------------------------------------------------------------
// Inspección técnica de Montevideo
// ---------------------------------------------------------------------------------------------

/**
 * Frecuencia: Digesto Departamental, art. R.424.156.5, autos particulares. Precio: Aut/ok, abril de
 * 2026, IVA incluido. Sólo Montevideo: no se encontró una obligación equivalente publicada por otras
 * intendencias, y la página lo dice.
 */
export const CAR_INSPECTION = Object.freeze({
  priceUyu: 3_350,
  asOf: '2026-04-01',
  firstAge: 5,
  sourceUrl: 'https://normativa.montevideo.gub.uy/articulos/65183',
  priceUrl: 'https://autok.com.uy',
})

/** Los años en que le toca entre los 5 y los 15 de antigüedad; después depende de la fecha exacta. */
export function carInspectionDue(
  modelYear: number,
  currentYear: number
): { year: number | null; every: string } {
  const age = currentYear - modelYear
  if (age > 25) return { year: null, every: 'todos los años' }
  if (age > 14) return { year: null, every: 'cada 2 años' }
  const ages = [5, 8, 11, 14]
  const next = ages.find(item => item >= age)
  return { year: next === undefined ? null : modelYear + next, every: 'cada 3 años' }
}

// ---------------------------------------------------------------------------------------------
// «¿Cuánto pagás de seguro?»
// ---------------------------------------------------------------------------------------------

export const CAR_INSURERS = [
  'BSE',
  'Porto Seguro',
  'MAPFRE',
  'SURA',
  'Sancor',
  'HDI',
  'San Cristóbal',
  'SBI',
  'Surco',
  'Berkley',
  'Barbuss',
  'Otra',
] as const
export const CAR_INSURANCE_COVERS = ['terceros', 'terceros-completo', 'total'] as const
export type CarInsuranceCover = (typeof CAR_INSURANCE_COVERS)[number]
export const CAR_INSURANCE_COVER_LABELS: Record<CarInsuranceCover, string> = {
  terceros: 'Terceros',
  'terceros-completo': 'Terceros, hurto e incendio',
  total: 'Todo riesgo',
}
/**
 * El deducible, con las opciones de la solicitud de seguro de auto del BSE (formulario 1549). Cambia mucho
 * la prima: sin él, dos respuestas de todo riesgo no se pueden comparar.
 */
export const CAR_INSURANCE_DEDUCTIBLES = ['sin', 'medio', '1', '2', '3', 'no-se'] as const
export type CarInsuranceDeductible = (typeof CAR_INSURANCE_DEDUCTIBLES)[number]
export const CAR_INSURANCE_DEDUCTIBLE_LABELS: Record<CarInsuranceDeductible, string> = {
  sin: 'Sin deducible',
  medio: 'Medio',
  '1': '1',
  '2': '2',
  '3': '3',
  'no-se': 'No sé',
}
/** Cómo se paga. En cuotas se pide igual el total del año: nunca una cuota, que no dice cuántas son. */
export const CAR_INSURANCE_PAYMENTS = ['contado', 'cuotas'] as const
export type CarInsurancePayment = (typeof CAR_INSURANCE_PAYMENTS)[number]
export const CAR_INSURANCE_PAYMENT_LABELS: Record<CarInsurancePayment, string> = {
  contado: 'Contado, una vez por año',
  cuotas: 'En cuotas',
}
export const CAR_INSURANCE_RANGE = Object.freeze({ min: 3_000, max: 500_000 })
/** Respuestas que necesita un modelo y cobertura para mostrar su rango. */
export const CAR_INSURANCE_MIN_ANSWERS = 5
/** El ancla del formulario en la ficha: el panel del costo de la tarjeta lleva ahí. */
export const CAR_INSURANCE_ANSWER_ANCHOR = 'cuanto-pagas-de-seguro'

/**
 * Una respuesta nueva. Nunca lleva datos de la persona (cédula, nacimiento, nombre, correo, teléfono):
 * `carInsuranceAnswerOf` arma el objeto campo por campo y lo demás del pedido no pasa.
 */
export interface CarInsuranceAnswer {
  marketSlug: string
  year: number
  cover: CarInsuranceCover
  insurer: (typeof CAR_INSURERS)[number]
  department: string
  deductible: CarInsuranceDeductible
  payment: CarInsurancePayment
  annualUyu: number
  clientId: string
}

/**
 * Lo guardado: las respuestas de antes del 2026-12-03 no tienen deducible ni forma de pago, y el
 * departamento era opcional.
 */
export type CarInsuranceStoredAnswer = Omit<
  CarInsuranceAnswer,
  'department' | 'deductible' | 'payment'
> & {
  department: string | null
  deductible?: CarInsuranceDeductible | null
  payment?: CarInsurancePayment | null
}

export type CarInsuranceAnswerError =
  | 'model'
  | 'year'
  | 'cover'
  | 'insurer'
  | 'department'
  | 'deductible'
  | 'payment'
  | 'amount'
  | 'client'

export interface CarInsuranceSummary {
  cover: CarInsuranceCover
  n: number
  /** En cuántos departamentos están esas respuestas (las viejas sin departamento no cuentan). */
  departments: number
  p25: number
  median: number
  p75: number
}

/** Los pesos como los escribe la gente: «35.000», «$ 35000», «38.450,00» (sin los centavos). */
export function carParseUyu(value: unknown): number | null {
  const digits = String(value ?? '')
    .replace(/[.,]\d{1,2}\D*$/, '')
    .replace(/\D/g, '')
  return digits ? Number(digits) : null
}

/** La cotización que escribe la persona. Por encima del tope no se suma: se avisa en el campo. */
export function carOwnInsurance(text: unknown): { annualUyu: number; error: string } {
  const annualUyu = carParseUyu(text) ?? 0
  return annualUyu > CAR_INSURANCE_RANGE.max
    ? {
        annualUyu: 0,
        error: `Revisá el monto: no sumamos más de ${formatCarUyu(CAR_INSURANCE_RANGE.max)} por año.`,
      }
    : { annualUyu, error: '' }
}

export function carInsuranceAnswerOf(
  input: Record<string, unknown>,
  departments: readonly string[],
  currentYear: number
): CarInsuranceAnswer | { error: CarInsuranceAnswerError } {
  const marketSlug = typeof input.marketSlug === 'string' ? input.marketSlug : ''
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(marketSlug) || marketSlug.length > 80)
    return { error: 'model' }
  const year = Number(input.year)
  if (!Number.isInteger(year) || year < 1950 || year > currentYear + 1) return { error: 'year' }
  const cover = CAR_INSURANCE_COVERS.find(item => item === input.cover)
  if (!cover) return { error: 'cover' }
  const deductible = CAR_INSURANCE_DEDUCTIBLES.find(item => item === input.deductible)
  if (!deductible) return { error: 'deductible' }
  const insurer = CAR_INSURERS.find(item => item === input.insurer)
  if (!insurer) return { error: 'insurer' }
  const department = departments.find(item => item === input.department)
  if (!department) return { error: 'department' }
  const payment = CAR_INSURANCE_PAYMENTS.find(item => item === input.payment)
  if (!payment) return { error: 'payment' }
  const annualUyu = carParseUyu(input.annualUyu)
  if (
    annualUyu === null ||
    annualUyu < CAR_INSURANCE_RANGE.min ||
    annualUyu > CAR_INSURANCE_RANGE.max
  )
    return { error: 'amount' }
  const clientId = typeof input.clientId === 'string' ? input.clientId : ''
  if (!/^[\w-]{8,64}$/.test(clientId)) return { error: 'client' }
  return { marketSlug, year, cover, insurer, department, deductible, payment, annualUyu, clientId }
}

/** Los campos del formulario que no pasan, todos a la vez: la misma regla que `carInsuranceAnswerOf`. */
export function carInsuranceAnswerFieldErrors(
  input: Record<string, unknown>,
  departments: readonly string[]
): CarInsuranceAnswerError[] {
  const annualUyu = carParseUyu(input.annualUyu)
  const checks: Array<[CarInsuranceAnswerError, boolean]> = [
    ['deductible', (CAR_INSURANCE_DEDUCTIBLES as readonly unknown[]).includes(input.deductible)],
    ['insurer', (CAR_INSURERS as readonly unknown[]).includes(input.insurer)],
    ['department', (departments as readonly unknown[]).includes(input.department)],
    ['payment', (CAR_INSURANCE_PAYMENTS as readonly unknown[]).includes(input.payment)],
    [
      'amount',
      annualUyu !== null &&
        annualUyu >= CAR_INSURANCE_RANGE.min &&
        annualUyu <= CAR_INSURANCE_RANGE.max,
    ],
  ]
  return checks.filter(([, ok]) => !ok).map(([field]) => field)
}

/** Lo que le dice el formulario a la persona por cada campo que no pasa; los demás errores son del sitio. */
export function carInsuranceAnswerMessage(
  error: CarInsuranceAnswerError,
  payment: CarInsurancePayment | null
): string {
  const range = `entre ${formatCarUyu(CAR_INSURANCE_RANGE.min)} y ${formatCarUyu(CAR_INSURANCE_RANGE.max)}`
  switch (error) {
    case 'deductible':
      return 'Elegí el deducible. Si no lo sabés, «No sé».'
    case 'insurer':
      return 'Elegí la compañía.'
    case 'department':
      return 'Elegí el departamento.'
    case 'payment':
      return 'Elegí cómo lo pagás.'
    case 'amount':
      return payment === 'cuotas'
        ? `Escribí lo que suman las cuotas del año, ${range}.`
        : `Escribí el total del año, ${range}.`
    default:
      return 'No se pudo enviar. Probá de nuevo en un rato.'
  }
}

/** El renglón de una cobertura: sólo agregados (cuántos, en cuántos departamentos, entre qué cifras). */
export function carInsuranceSummaryLine(item: CarInsuranceSummary): string {
  const where =
    item.departments === 0
      ? ''
      : item.departments === 1
        ? ', de un departamento,'
        : `, de ${item.departments} departamentos,`
  return `${CAR_INSURANCE_COVER_LABELS[item.cover]}: la mitad de ${item.n} dueños${where} paga entre ${formatCarUyu(item.p25)} y ${formatCarUyu(item.p75)} por año.`
}

/** El rango de cada cobertura con cinco respuestas o más; con menos no hay nada que mostrar. */
export function carInsuranceSummary(
  answers: ReadonlyArray<{ cover: string; annualUyu: number; department?: string | null }>
): CarInsuranceSummary[] {
  return CAR_INSURANCE_COVERS.flatMap(cover => {
    const mine = answers.filter(answer => answer.cover === cover)
    const values = mine.map(answer => answer.annualUyu).sort((a, b) => a - b)
    if (values.length < CAR_INSURANCE_MIN_ANSWERS) return []
    const at = (share: number): number => {
      const position = (values.length - 1) * share
      const low = Math.floor(position)
      const high = Math.ceil(position)
      return Math.round(values[low]! + (values[high]! - values[low]!) * (position - low))
    }
    const departments = new Set(mine.map(answer => answer.department).filter(Boolean)).size
    return [{ cover, n: values.length, departments, p25: at(0.25), median: at(0.5), p75: at(0.75) }]
  })
}
