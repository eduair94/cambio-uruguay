// El tasador de /cuanto-vale-mi-moto-uruguay: cuánto PIDEN hoy por motos como la tuya y, si te
// ofrecen una, si el precio que te piden está dentro de lo que pide el mercado.
//
// Es pura para que los tests la ejerciten sin Nuxt y para poder medirla: el endpoint junta los
// avisos vigentes del catálogo de /motos-usadas-uruguay y la llama una vez por pedido. Nada de esto
// es una tasación: son precios PEDIDOS.
//
// POR QUÉ NO ES EL TASADOR DE AUTOS CON OTRA COLECCIÓN. El de autos (`carsValuation.ts`) busca la
// cohorte de modelo + año, que existe porque hay ~20.000 avisos. De motos hay ~1.200, repartidos en
// cientos de nombres de modelo: medido el 2026-11-30 sobre 1.185 avisos limpios, sólo 42 modelos
// tienen cinco avisos o más, y juntos son la cuarta parte del catálogo. Con la regla de autos la
// página contestaría «no hay datos» casi siempre. Lo que se midió, tasando cada aviso con todos los
// demás (dejando uno afuera) y comparando contra lo que de verdad pide:
//
//   * mismo MODELO, llevando cada aviso al año y los km pedidos: error mediano 12 %, pero sólo
//     alcanza al 18 % de los avisos;
//   * misma MARCA y cilindrada a ±10 %: error mediano 15 % y alcanza al 71 % — dentro de una marca
//     la cilindrada explica casi todo el precio;
//   * misma cilindrada y tipo de CUALQUIER marca: error mediano 28 %. Una Yumbo y una Honda de
//     125 cc no cuestan lo mismo, así que ese escalón NO existe: ahí la página se abstiene.
//
// De ahí la escalera: modelo → marca + cilindrada → nada. Y el resultado dice siempre en cuál cayó.
//
// CUATRO REGLAS QUE LA PÁGINA TIENE QUE PODER EXPLICAR:
//  * Se compara contra avisos LIMPIOS: sin riesgo declarado (deuda, choque, papeles), sin marcas y
//    con la moneda leída, no deducida. Es la regla de `carInsightClean`.
//  * Sin cinco comparables no hay número. Con tres avisos un cuartil es ruido.
//  * El año y los km de cada comparable se llevan a los tuyos con lo que el PROPIO catálogo dice
//    que pesan (regresión dentro de cada modelo, todos los modelos juntos), no con un porcentaje de
//    manual. La corrección por km nunca pasa del 25 %.
//  * El veredicto mira el RANGO, no la mediana: con un error mediano de 12-15 % decir «5 % caro»
//    sería afirmar más de lo que el dato sostiene. Dentro de la mitad central es «dentro del rango».
//
// LOS COMPARABLES DE AÑOS CERCANOS PESAN MÁS (desde el 2026-11-30). Cuando hay que abrir la ventana a
// «todos los años», un modelo junta generaciones distintas bajo el mismo nombre y la caída anual
// medida (2 %) no alcanza para llevar una moto de 2026 a 2014: una Yamaha FZ 2014 salía tasada en
// US$ 2.759 con dos avisos reales de 2014 a 1.750 y 2.100, porque pesaban igual que seis de otras
// generaciones. Con peso 1 / (1 + años de diferencia) el error del escalón de marca y cilindrada
// con todos los años baja de 19 % a 15 %, y el total del escalón de 16 % a 15 %.
import type { FaqItem } from './faqAnswers'
import type { MotoPublicListing } from './motosPublic'

export const MOTO_VALUATION_PATH = '/cuanto-vale-mi-moto-uruguay'
/** Comparables mínimos para dar un número. */
export const MOTO_VALUATION_MIN_SAMPLE = 5
/** Qué tan lejos puede estar la cilindrada de un comparable de la tuya (escalón de marca). */
export const MOTO_VALUATION_CC_TOLERANCE = 0.1
/** El ajuste por kilómetros no se estira más que esto: más allá es extrapolar. */
export const MOTO_VALUATION_MAX_KM_ADJUSTMENT = 0.25
/** Cuánto por fuera del rango tiene que estar un precio para decir «muy». */
export const MOTO_VALUATION_FAR = 0.15
/** Ventanas de año que se prueban en orden; `null` = todos los años del grupo. */
export const MOTO_VALUATION_YEAR_WINDOWS: ReadonlyArray<number | null> = [1, 2, 3, null]
/** Filas con km creíbles que hacen falta para medir los coeficientes en vez de usar el respaldo. */
export const MOTO_VALUATION_MIN_COEFFICIENT_ROWS = 120
/**
 * El respaldo si el catálogo no alcanza para medir: lo que dio la medición del 2026-11-30
 * (315 avisos de modelos con cuatro o más avisos con km creíbles).
 */
export const MOTO_VALUATION_FALLBACK = Object.freeze({ annualDrop: 0.022, perTenThousandKm: 0.033 })
/** Ningún coeficiente medido se usa fuera de esta banda: afuera es un catálogo raro, no un mercado. */
const COEFFICIENT_MAX = 0.12

export type MotoValuationRow = Pick<
  MotoPublicListing,
  | 'key'
  | 'brand'
  | 'brandSlug'
  | 'model'
  | 'modelSlug'
  | 'marketSlug'
  | 'title'
  | 'year'
  | 'km'
  | 'price'
  | 'currency'
  | 'priceUsd'
  | 'currencyInferred'
  | 'displacement'
  | 'fuel'
  | 'sellerType'
  | 'picture'
  | 'department'
  | 'flags'
> & {
  /** Para tasar sólo importa SI el aviso declara algo, no qué: una lista vacía es «limpio». */
  risks?: ReadonlyArray<unknown>
}

/** Ni riesgo declarado, ni marcas, ni moneda deducida: lo que vale como «el mercado». */
export const motoValuationClean = (row: MotoValuationRow): boolean =>
  row.priceUsd > 0 &&
  !row.currencyInferred &&
  !row.flags?.length &&
  !row.risks?.length &&
  Number.isInteger(row.year) &&
  row.year >= 1980

/** Kilometrajes de relleno que los vendedores escriben cuando no quieren poner el real. */
const PLACEHOLDER_KM = new Set([1, 1234, 12345, 123456, 111111, 99999, 999999])

/**
 * Los km del aviso si son creíbles; null si no. La misma guarda que `carInsightTrustedKm`, con los
 * números de una moto: nada pasa de 300.000 y, desde los tres años, se exigen 300 km por año.
 */
export function motoValuationTrustedKm(
  row: Pick<MotoValuationRow, 'km' | 'year'>,
  nowYear: number
): number | null {
  const km = row.km
  if (km === null || km === undefined || km < 0 || km > 300_000 || PLACEHOLDER_KM.has(km))
    return null
  const age = nowYear - row.year
  if (age >= 3 && km < 300 * age) return null
  return km
}

const isElectric = (row: Pick<MotoValuationRow, 'fuel'>): boolean => row.fuel === 'electrica'

function quantile(sorted: readonly number[], q: number): number {
  if (!sorted.length) return 0
  const position = (sorted.length - 1) * q
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  return sorted[lower]! + (sorted[upper]! - sorted[lower]!) * (position - lower)
}

const sortedCopy = (values: readonly number[]): number[] => [...values].sort((a, b) => a - b)

/**
 * Cuantil con pesos. Cada valor ocupa en la escala un tramo proporcional a su peso y se lo ubica en
 * el medio de ese tramo; la escala se estira para que el más barato quede en 0 y el más caro en 1,
 * y entre vecinos se interpola. Con todos los pesos iguales da EXACTAMENTE el cuantil de siempre
 * (ordenar e interpolar por posición), así que un grupo de un solo año no cambia de número.
 */
export function motoWeightedQuantile(
  items: ReadonlyArray<{ value: number; weight: number }>,
  q: number
): number {
  const sorted = items.filter(item => item.weight > 0).sort((a, b) => a.value - b.value)
  if (!sorted.length) return 0
  const first = sorted[0]!
  const last = sorted[sorted.length - 1]!
  const total = sorted.reduce((sum, item) => sum + item.weight, 0)
  const span = total - first.weight / 2 - last.weight / 2
  if (!(span > 0)) return first.value
  let seen = 0
  const points = sorted.map(item => {
    const at = (seen + item.weight / 2 - first.weight / 2) / span
    seen += item.weight
    return { at, value: item.value }
  })
  if (q <= 0) return first.value
  if (q >= 1) return last.value
  for (let index = 1; index < points.length; index++) {
    const upper = points[index]!
    if (q > upper.at) continue
    const lower = points[index - 1]!
    if (upper.at === lower.at) return upper.value
    return lower.value + ((upper.value - lower.value) * (q - lower.at)) / (upper.at - lower.at)
  }
  return last.value
}

/** Un comparable del mismo año pesa 1; a un año, la mitad; a tres, un cuarto. */
export const motoValuationYearWeight = (rowYear: number, requestYear: number): number =>
  1 / (1 + Math.abs(rowYear - requestYear))

export interface MotoValuationCoefficients {
  /** Cuánto menos se pide por cada año de antigüedad, a igualdad de modelo y km. */
  annualDrop: number
  /** Cuánto menos se pide por cada 10.000 km de más, a igualdad de modelo y año. */
  perTenThousandKm: number
  /** Avisos que entraron en la medición (0 si se usó el respaldo). */
  rows: number
  measured: boolean
}

const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

/**
 * Lo que pesan un año y 10.000 km en el precio pedido, medido DENTRO de cada modelo (así una
 * Yumbo no se compara con una BMW) y con todos los modelos juntos: se le resta a cada aviso la
 * media de su modelo en año, km y logaritmo del precio, y sobre esos desvíos se ajustan los dos
 * coeficientes a la vez. Juntos, porque el año y los km van de la mano: medidos por separado, cada
 * uno se queda con el efecto del otro.
 */
export function motoValuationCoefficients(
  rows: readonly MotoValuationRow[],
  nowYear: number
): MotoValuationCoefficients {
  const groups = new Map<string, { year: number; km: number; logPrice: number }[]>()
  for (const row of rows) {
    if (!motoValuationClean(row)) continue
    const km = motoValuationTrustedKm(row, nowYear)
    if (km === null) continue
    const id = `${row.brandSlug}|${row.modelSlug}|${isElectric(row) ? 'e' : 'c'}`
    const list = groups.get(id) ?? []
    list.push({ year: row.year, km: km / 10_000, logPrice: Math.log(row.priceUsd) })
    groups.set(id, list)
  }
  let n = 0
  let syy = 0
  let syk = 0
  let skk = 0
  let syp = 0
  let skp = 0
  for (const list of groups.values()) {
    if (list.length < 4) continue
    const mean = (pick: (item: (typeof list)[number]) => number) =>
      list.reduce((sum, item) => sum + pick(item), 0) / list.length
    const year = mean(item => item.year)
    const km = mean(item => item.km)
    const logPrice = mean(item => item.logPrice)
    for (const item of list) {
      const dy = item.year - year
      const dk = item.km - km
      const dp = item.logPrice - logPrice
      syy += dy * dy
      syk += dy * dk
      skk += dk * dk
      syp += dy * dp
      skp += dk * dp
      n++
    }
  }
  const determinant = syy * skk - syk * syk
  if (n < MOTO_VALUATION_MIN_COEFFICIENT_ROWS || !(determinant > 0)) {
    return { ...MOTO_VALUATION_FALLBACK, rows: 0, measured: false }
  }
  const yearCoefficient = (syp * skk - skp * syk) / determinant
  const kmCoefficient = (skp * syy - syp * syk) / determinant
  return {
    annualDrop: clamp(1 - Math.exp(-yearCoefficient), 0, COEFFICIENT_MAX),
    perTenThousandKm: clamp(1 - Math.exp(kmCoefficient), 0, COEFFICIENT_MAX),
    rows: n,
    measured: true,
  }
}

export interface MotoValuationRequest {
  brandSlug: string
  /** null = «mi modelo no está en la lista»: se tasa por marca y cilindrada. */
  modelSlug: string | null
  /** La cilindrada de la moto; null la toma de los avisos del modelo elegido. */
  displacement: number | null
  electric: boolean
  year: number
  km: number | null
}

export interface MotoValuationComparable {
  row: MotoValuationRow
  /** El precio del aviso llevado al año y los km pedidos. */
  adjustedUsd: number
}

export type MotoValuationBasis = 'modelo' | 'marca-cilindrada'

export interface MotoValuationEstimate {
  basis: MotoValuationBasis
  /** ±N años alrededor del pedido; null = todos los años del grupo. */
  yearWindow: number | null
  yearFrom: number
  yearTo: number
  /** La cilindrada con la que se armó el escalón de marca (null en el de modelo). */
  displacement: number | null
  n: number
  low: number
  mid: number
  high: number
  /** El aviso más barato y el más caro del grupo, ya llevados a tu año y km. */
  min: number
  max: number
  kmMedian: number | null
  /** Se usaron tus km para corregir (los diste y son creíbles). */
  kmAdjusted: boolean
  comparables: MotoValuationComparable[]
}

/** Por qué no hay número, para que la página lo diga en vez de mostrar un hueco. */
export type MotoValuationMiss = 'sin-cilindrada' | 'pocos-avisos'

export interface MotoValuationResult {
  estimate: MotoValuationEstimate | null
  miss: MotoValuationMiss | null
  /** La cilindrada que se usó (la pedida, o la mediana de los avisos del modelo). */
  displacement: number | null
  /** Avisos limpios del modelo pedido, de cualquier año: lo que hay aunque no alcance. */
  modelListings: number
}

const median = (values: readonly number[]): number => quantile(sortedCopy(values), 0.5)

function adjust(
  row: MotoValuationRow,
  request: MotoValuationRequest,
  requestKm: number | null,
  coefficients: MotoValuationCoefficients,
  nowYear: number
): number {
  // Un comparable más NUEVO que tu moto pide más: se lo baja (1 − caída) por cada año de ventaja.
  let value = row.priceUsd * (1 - coefficients.annualDrop) ** (row.year - request.year)
  const rowKm = motoValuationTrustedKm(row, nowYear)
  if (requestKm !== null && rowKm !== null) {
    const raw = (1 - coefficients.perTenThousandKm) ** ((requestKm - rowKm) / 10_000)
    value *= clamp(raw, 1 - MOTO_VALUATION_MAX_KM_ADJUSTMENT, 1 + MOTO_VALUATION_MAX_KM_ADJUSTMENT)
  }
  return value
}

/** Los comparables más parecidos primero: por año, después por km, después por precio. */
function byCloseness(request: MotoValuationRequest, requestKm: number | null, nowYear: number) {
  const kmGap = (row: MotoValuationRow): number => {
    const km = motoValuationTrustedKm(row, nowYear)
    return requestKm === null || km === null ? Number.MAX_SAFE_INTEGER : Math.abs(km - requestKm)
  }
  return (a: MotoValuationComparable, b: MotoValuationComparable): number =>
    Math.abs(a.row.year - request.year) - Math.abs(b.row.year - request.year) ||
    kmGap(a.row) - kmGap(b.row) ||
    a.row.priceUsd - b.row.priceUsd ||
    a.row.key.localeCompare(b.row.key)
}

function estimateFrom(
  group: readonly MotoValuationRow[],
  basis: MotoValuationBasis,
  displacement: number | null,
  request: MotoValuationRequest,
  coefficients: MotoValuationCoefficients,
  nowYear: number
): MotoValuationEstimate | null {
  const requestKm =
    request.km === null
      ? null
      : motoValuationTrustedKm({ km: request.km, year: request.year }, nowYear)
  for (const window of MOTO_VALUATION_YEAR_WINDOWS) {
    const rows =
      window === null ? group : group.filter(row => Math.abs(row.year - request.year) <= window)
    if (rows.length < MOTO_VALUATION_MIN_SAMPLE) continue
    const comparables = rows
      .map(row => ({ row, adjustedUsd: adjust(row, request, requestKm, coefficients, nowYear) }))
      .sort(byCloseness(request, requestKm, nowYear))
    const prices = sortedCopy(comparables.map(item => item.adjustedUsd))
    const weighted = comparables.map(item => ({
      value: item.adjustedUsd,
      weight: motoValuationYearWeight(item.row.year, request.year),
    }))
    const kms = rows
      .map(row => motoValuationTrustedKm(row, nowYear))
      .filter((km): km is number => km !== null)
    const years = rows.map(row => row.year)
    return {
      basis,
      yearWindow: window,
      yearFrom: Math.min(...years),
      yearTo: Math.max(...years),
      displacement: basis === 'marca-cilindrada' ? displacement : null,
      n: rows.length,
      low: Math.round(motoWeightedQuantile(weighted, 0.25)),
      mid: Math.round(motoWeightedQuantile(weighted, 0.5)),
      high: Math.round(motoWeightedQuantile(weighted, 0.75)),
      min: Math.round(prices[0]!),
      max: Math.round(prices[prices.length - 1]!),
      kmMedian: kms.length ? Math.round(median(kms)) : null,
      kmAdjusted: requestKm !== null,
      comparables,
    }
  }
  return null
}

/**
 * La escalera: primero los avisos del mismo modelo; si no alcanzan, los de la misma marca con una
 * cilindrada a ±10 % de la tuya. `excludeKey` saca un aviso del grupo: lo usa la medición que tasa
 * cada aviso con todos los demás.
 */
export function estimateMotoValue(
  rows: readonly MotoValuationRow[],
  request: MotoValuationRequest,
  coefficients: MotoValuationCoefficients,
  options: { nowYear?: number; excludeKey?: string } = {}
): MotoValuationResult {
  const nowYear = options.nowYear ?? new Date().getUTCFullYear()
  const pool = rows.filter(
    row =>
      row.key !== options.excludeKey &&
      row.brandSlug === request.brandSlug &&
      isElectric(row) === request.electric &&
      motoValuationClean(row)
  )
  const sameModel = request.modelSlug ? pool.filter(row => row.modelSlug === request.modelSlug) : []
  const modelDisplacements = sameModel
    .map(row => row.displacement)
    .filter((value): value is number => typeof value === 'number' && value > 0)
  const displacement =
    request.displacement && request.displacement > 0
      ? request.displacement
      : modelDisplacements.length
        ? Math.round(median(modelDisplacements))
        : null

  const byModel = estimateFrom(sameModel, 'modelo', displacement, request, coefficients, nowYear)
  if (byModel) {
    return { estimate: byModel, miss: null, displacement, modelListings: sameModel.length }
  }
  if (displacement === null) {
    return { estimate: null, miss: 'sin-cilindrada', displacement, modelListings: sameModel.length }
  }
  const sameSize = pool.filter(
    row =>
      typeof row.displacement === 'number' &&
      row.displacement > 0 &&
      Math.abs(row.displacement / displacement - 1) <= MOTO_VALUATION_CC_TOLERANCE
  )
  const byBrand = estimateFrom(
    sameSize,
    'marca-cilindrada',
    displacement,
    request,
    coefficients,
    nowYear
  )
  return {
    estimate: byBrand,
    miss: byBrand ? null : 'pocos-avisos',
    displacement,
    modelListings: sameModel.length,
  }
}

export type MotoValuationVerdict = 'muy-bajo' | 'bajo' | 'justo' | 'alto' | 'muy-alto'

export interface MotoValuationPosition {
  verdict: MotoValuationVerdict
  /** El precio pedido contra la mediana del grupo: −0,12 = 12 % por debajo. */
  gap: number
  /** Qué parte de los comparables (ya llevados a tu año y km) pide menos que esto. */
  cheaperShare: number
}

/**
 * Dónde cae un precio pedido. Dentro de la mitad central es «dentro del rango»; afuera, «bajo» o «alto», y
 * «muy» recién a más de 15 % del borde del rango.
 */
export function motoValuationPosition(
  askingUsd: number,
  estimate: Pick<MotoValuationEstimate, 'low' | 'mid' | 'high' | 'comparables'>
): MotoValuationPosition {
  let verdict: MotoValuationVerdict = 'justo'
  if (askingUsd < estimate.low) {
    verdict = askingUsd < estimate.low * (1 - MOTO_VALUATION_FAR) ? 'muy-bajo' : 'bajo'
  } else if (askingUsd > estimate.high) {
    verdict = askingUsd > estimate.high * (1 + MOTO_VALUATION_FAR) ? 'muy-alto' : 'alto'
  }
  const cheaper = estimate.comparables.filter(item => item.adjustedUsd < askingUsd).length
  return {
    verdict,
    gap: estimate.mid > 0 ? askingUsd / estimate.mid - 1 : 0,
    cheaperShare: estimate.comparables.length ? cheaper / estimate.comparables.length : 0,
  }
}

export const MOTO_VALUATION_VERDICT_LABELS: Record<MotoValuationVerdict, string> = {
  'muy-bajo': 'Muy por debajo del rango',
  bajo: 'Por debajo del rango',
  justo: 'Dentro del rango',
  alto: 'Por encima del rango',
  'muy-alto': 'Muy por encima del rango',
}

export interface MotoValuationModelOption {
  slug: string
  /** `marca-modelo`, como lo filtra el directorio (`?modelo=`). */
  marketSlug: string
  name: string
  /** Avisos limpios del modelo. */
  listings: number
  /** Cilindrada mediana de esos avisos; null si ninguno la trae. */
  displacement: number | null
  electric: boolean
  yearFrom: number
  yearTo: number
}

export interface MotoValuationBrandOption {
  slug: string
  name: string
  listings: number
  models: MotoValuationModelOption[]
}

/** Las marcas y modelos del formulario, con lo que hace falta para prellenar la cilindrada. */
export function motoValuationOptions(
  rows: readonly MotoValuationRow[]
): MotoValuationBrandOption[] {
  const brands = new Map<string, { name: string; rows: MotoValuationRow[] }>()
  for (const row of rows) {
    if (!motoValuationClean(row) || !row.brandSlug) continue
    const brand = brands.get(row.brandSlug) ?? { name: row.brand, rows: [] }
    brand.rows.push(row)
    brands.set(row.brandSlug, brand)
  }
  return [...brands.entries()]
    .map(([slug, brand]) => {
      const models = new Map<string, MotoValuationRow[]>()
      for (const row of brand.rows) {
        if (!row.modelSlug) continue
        const id = `${row.modelSlug}|${isElectric(row) ? 'e' : 'c'}`
        const list = models.get(id) ?? []
        list.push(row)
        models.set(id, list)
      }
      return {
        slug,
        name: brand.name,
        listings: brand.rows.length,
        models: [...models.values()]
          .map(list => {
            const sizes = list
              .map(row => row.displacement)
              .filter((value): value is number => typeof value === 'number' && value > 0)
            const years = list.map(row => row.year)
            return {
              slug: list[0]!.modelSlug,
              marketSlug: list[0]!.marketSlug,
              name: list[0]!.model,
              listings: list.length,
              displacement: sizes.length ? Math.round(median(sizes)) : null,
              electric: isElectric(list[0]!),
              yearFrom: Math.min(...years),
              yearTo: Math.max(...years),
            }
          })
          .sort((a, b) => b.listings - a.listings || a.name.localeCompare(b.name, 'es')),
      }
    })
    .sort((a, b) => b.listings - a.listings || a.name.localeCompare(b.name, 'es'))
}

export interface MotoValuationAccuracy {
  /** Avisos que se pudieron tasar con los demás. */
  covered: number
  total: number
  /** Error mediano: |estimado / pedido − 1|. */
  medianError: number
  /** Qué parte de los avisos cayó dentro del rango que le dio el tasador. */
  insideRange: number
}

/**
 * La prueba del tasador sobre el propio catálogo: cada aviso se tasa con TODOS LOS DEMÁS y se
 * compara con lo que pide. Se publica al lado del método, por escalón, para que el número de la
 * página venga con su margen.
 */
export function motoValuationAccuracy(
  rows: readonly MotoValuationRow[],
  coefficients: MotoValuationCoefficients,
  nowYear: number
): Record<MotoValuationBasis, MotoValuationAccuracy> {
  const clean = rows.filter(motoValuationClean)
  const errors: Record<MotoValuationBasis, number[]> = { modelo: [], 'marca-cilindrada': [] }
  const inside: Record<MotoValuationBasis, number> = { modelo: 0, 'marca-cilindrada': 0 }
  for (const row of clean) {
    const { estimate } = estimateMotoValue(
      clean,
      {
        brandSlug: row.brandSlug,
        modelSlug: row.modelSlug || null,
        displacement: row.displacement ?? null,
        electric: isElectric(row),
        year: row.year,
        km: row.km,
      },
      coefficients,
      { nowYear, excludeKey: row.key }
    )
    if (!estimate) continue
    errors[estimate.basis].push(Math.abs(estimate.mid / row.priceUsd - 1))
    if (row.priceUsd >= estimate.low && row.priceUsd <= estimate.high) inside[estimate.basis]++
  }
  const summary = (basis: MotoValuationBasis): MotoValuationAccuracy => ({
    covered: errors[basis].length,
    total: clean.length,
    medianError: errors[basis].length ? median(errors[basis]) : 0,
    insideRange: errors[basis].length ? inside[basis] / errors[basis].length : 0,
  })
  return { modelo: summary('modelo'), 'marca-cilindrada': summary('marca-cilindrada') }
}

// ── El pedido del formulario y la respuesta del endpoint ─────────────────────

/** Menos que esto no es el precio de una moto: es una seña, una cuota o un error de tipeo. */
export const MOTO_APPRAISAL_MIN_PRICE_USD = 100
export const MOTO_APPRAISAL_MAX_PRICE_USD = 150_000
/** Cuántos avisos parecidos viajan a la página. */
export const MOTO_APPRAISAL_COMPARABLES = 12

export interface MotoAppraisalQuery {
  brand: string
  model: string
  electric: boolean
  displacement: number | null
  year: number | null
  km: number | null
  /** El precio que te piden, en dólares. */
  priceUsd: number | null
}

const queryText = (value: unknown): string => (typeof value === 'string' ? value : '')
const querySlug = (value: unknown): string =>
  queryText(value)
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '')
    .slice(0, 80)
const queryWhole = (value: unknown, min: number, max: number): number | null => {
  const raw = queryText(value)
  const parsed = Number(raw.replace(/\D/g, ''))
  return raw && Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : null
}

/** Lo que llega por la URL, acotado: la misma función para la página y para el endpoint. */
export function normalizeMotoAppraisalQuery(
  input: Record<string, unknown>,
  nowYear: number = new Date().getUTCFullYear()
): MotoAppraisalQuery {
  return {
    brand: querySlug(input.marca),
    model: querySlug(input.modelo),
    electric: queryText(input.electrica) === '1',
    displacement: queryWhole(input.cc, 40, 2_500),
    year: queryWhole(input.anio, 1980, nowYear + 1),
    km: queryWhole(input.km, 0, 300_000),
    priceUsd: queryWhole(input.precio, MOTO_APPRAISAL_MIN_PRICE_USD, MOTO_APPRAISAL_MAX_PRICE_USD),
  }
}

/** La consulta como va en la URL: sólo lo que la persona completó. */
export function motoAppraisalQueryParams(query: MotoAppraisalQuery): Record<string, string> {
  const params: Record<string, string> = {}
  if (query.brand) params.marca = query.brand
  if (query.model) params.modelo = query.model
  if (query.electric) params.electrica = '1'
  if (query.displacement !== null) params.cc = String(query.displacement)
  if (query.year !== null) params.anio = String(query.year)
  if (query.km !== null) params.km = String(query.km)
  if (query.priceUsd !== null) params.precio = String(query.priceUsd)
  return params
}

export interface MotoAppraisalEstimate extends MotoValuationEstimate {
  /** Los precios de TODOS los comparables (ya llevados a tu año y km), para dibujar el mercado. */
  prices: number[]
}

export interface MotoAppraisalResponse {
  generatedAt: string
  brand: { slug: string; name: string }
  model: { slug: string; marketSlug: string; name: string } | null
  request: MotoValuationRequest & { priceUsd: number | null }
  /** `comparables` viene recortado a los más parecidos; `n` y `prices` son del grupo entero. */
  estimate: MotoAppraisalEstimate | null
  miss: MotoValuationMiss | null
  displacement: number | null
  modelListings: number
  position: MotoValuationPosition | null
  coefficients: MotoValuationCoefficients
  accuracy: Record<MotoValuationBasis, MotoValuationAccuracy>
  usdUyu: number | null
  fuel: { super95: number; asOf: string | null } | null
}

export interface MotoAppraisalOptionsResponse {
  generatedAt: string
  /** Avisos limpios que entran en el tasador. */
  listings: number
  /** Las marcas, sin sus modelos: son cientos y viajan de a una marca, cuando se la elige. */
  brands: Array<Pick<MotoValuationBrandOption, 'slug' | 'name' | 'listings'>>
  /** Los modelos de la marca pedida con `?marca=`; vacío si no se pidió ninguna. */
  models: MotoValuationModelOption[]
  /** Los modelos con más avisos de todo el catálogo, para decir dónde el rango es más fino. */
  topModels: string[]
  /** Para que la página diga sus números aunque todavía no se haya tasado nada. */
  coefficients: MotoValuationCoefficients
  accuracy: Record<MotoValuationBasis, MotoValuationAccuracy>
}

/**
 * Las preguntas de la página. Texto plano (va también al FAQPage) y sin cifras que se muevan: las
 * que cambian con el catálogo —los coeficientes, el margen medido— las imprime la página al lado
 * del método, con el dato del día.
 */
export const MOTO_VALUATION_FAQ: readonly FaqItem[] = Object.freeze([
  {
    id: 'moto-valuation-how',
    question: '¿Cómo se calcula cuánto vale una moto usada?',
    answer:
      'Con lo que se pide hoy por motos parecidas. Tomamos los avisos vigentes del mismo modelo, llevamos cada uno a tu año y tus kilómetros con lo que el propio catálogo dice que pesan, y miramos sus precios: la mediana es el precio de mercado y el cuarto más barato y el más caro marcan el rango. Son precios pedidos, no de ventas cerradas.',
  },
  {
    id: 'moto-valuation-brand',
    question: '¿Por qué a veces compara con otros modelos de la marca?',
    answer:
      'Porque de motos hay muchos menos avisos que de autos y están repartidos en cientos de modelos. Cuando el tuyo no junta cinco avisos comparamos con motos de la misma marca y una cilindrada a ±10 %, y lo decimos en el resultado. No mezclamos marcas: una 125 cc de una marca no cuesta lo que la de otra, y ahí preferimos no dar número.',
  },
  {
    id: 'moto-valuation-expensive',
    question: '¿Cómo sé si una moto usada está cara?',
    answer:
      'Poné el precio que te piden junto con la marca, la cilindrada, el año y los kilómetros. Si cae dentro de la mitad central de los avisos comparables está en precio; por debajo o por encima del rango te lo decimos, y también cuántos comparables piden menos. Un precio muy por debajo suele tener un motivo: preguntá por los papeles y la patente antes de señar.',
  },
  {
    id: 'moto-valuation-patente',
    question: '¿Cuánto se paga de patente por una moto?',
    answer:
      'Depende de la cilindrada. Desde 500 cc, una moto 0 km paga 5 % de su valor de mercado sin IVA y una usada empadronada en los dos últimos años, 4,5 %. Hasta 499 cc no hay una fórmula nacional: la de una 0 km la fija la intendencia donde se empadrona y la de una usada es el importe del año anterior ajustado por IPC, así que el monto se consulta con la matrícula.',
    link: { label: 'Calculadora de patente', to: '/calculadora-de-patente-uruguay' },
  },
  {
    id: 'moto-valuation-costs',
    question: '¿Cuánto cuesta mantener una moto por mes?',
    answer:
      'Sumamos la nafta (con los kilómetros y el consumo que pongas), el seguro obligatorio con la prima promedio que publica el Banco Central y un mantenimiento estimado; la patente entra sólo cuando tiene fórmula. La pérdida de valor se muestra aparte, porque no sale del bolsillo todos los meses. El seguro voluntario y la cochera los escribís vos: no hay una tarifa publicada.',
  },
])
