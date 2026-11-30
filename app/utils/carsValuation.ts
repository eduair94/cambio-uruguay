// El tasador de /cuanto-vale-mi-auto-uruguay y la guía de /vender-mi-auto-uruguay.
//
// No es una tasación: es cuánto PIDEN hoy por autos como el tuyo, corregido por kilómetros. Lo que te
// van a pagar es otra cosa —una automotora que te lo toma, por ejemplo, ofrece menos que el precio de
// sus propios avisos— y ese dato no lo tenemos, así que la página no lo inventa.
import type { PublicCarMarketRow, PublicCarMarketSnapshot, PublicCarValuation } from './carsPublic'

export const CAR_VALUATION_PATH = '/cuanto-vale-mi-auto-uruguay'
export const CAR_SELL_PATH = '/vender-mi-auto-uruguay'
/** Avisos mínimos de la cohorte para dar un número. */
export const CAR_VALUATION_MIN_SAMPLE = 5
/** El ajuste por kilómetros no se estira más que esto: más allá es extrapolar. */
export const CAR_VALUATION_MAX_KM_ADJUSTMENT = 0.25
/**
 * Cuando el año pedido no junta avisos, se suman los de los años vecinos, abriendo de a uno: ±1,
 * ±2, ±3, hasta juntar cinco. Más lejos que tres años no se va: ya es otra generación del modelo.
 */
export const CAR_VALUATION_YEAR_WINDOWS: readonly number[] = Object.freeze([1, 2, 3])
/**
 * Cuánto más se pide por el mismo modelo por cada año más nuevo, a igualdad de kilómetros. Medido
 * el 2026-11-30 dentro de cada modelo (15.023 avisos limpios, todos los modelos juntos, con los km
 * en la misma cuenta para no contarlos dos veces): 4,7 % por año.
 */
export const CAR_VALUATION_YEAR_STEP = 0.047
/**
 * El rango de los años vecinos sale angosto: promediar cuartiles de varios años achica la
 * dispersión, y un año con un solo aviso no tiene cuartiles. Se ensancha por este factor, calibrado
 * para que contenga la misma parte de los avisos reales que el rango de un año con muestra propia
 * (46 %): con 1,8 contiene el 47 %.
 */
export const CAR_VALUATION_NEIGHBOUR_SPREAD = 1.8
/**
 * Error mediano de cada escalón, medido el 2026-11-30 tasando cada aviso limpio con todos los demás
 * (16.316 avisos, con el snapshot armado como lo arma el backend) y comparando contra lo que pide:
 * 8,0 % con el año propio (67 % de los avisos) y 9,8 %, 10,9 % y 11,5 % sumando los años vecinos a
 * uno, dos y tres de distancia (17 %, 4 % y 2 %). La página lo publica al lado del número.
 */
export const CAR_VALUATION_MEASURED_ERROR: Readonly<Record<'year' | 1 | 2 | 3, number>> =
  Object.freeze({ year: 0.08, 1: 0.1, 2: 0.11, 3: 0.12 })

export interface CarValuationRequest {
  year: number
  km: number | null
  /** Versión, motor y caja de una fila de la cohorte, si la persona la eligió. */
  rowKey: string | null
}

export interface CarValuationEstimate {
  /**
   * `version`: misma versión, motor y caja; `year`: mismo modelo y año; `years`: el año pedido no
   * junta avisos y se usaron los años vecinos, llevados al pedido.
   */
  basis: 'version' | 'year' | 'years'
  /**
   * La cohorte de la que sale el número. Con `years` es una fila armada: los avisos de los años
   * vecinos sumados y sus precios ya llevados al año pedido (antes de corregir por km).
   */
  row: PublicCarMarketRow
  /** Con `years`: cuántos años hacia cada lado hubo que abrir, y qué años entraron. */
  window: number | null
  yearFrom: number
  yearTo: number
  /** Por cuánto se multiplicaron los precios de la cohorte para llevarlos a tus kilómetros. */
  kmFactor: number
  kmCapped: boolean
  low: number
  mid: number
  high: number
  /** Los tres precios de publicación, redondeados como redondea el mercado. */
  suggested: { quick: number; market: number; ceiling: number }
}

export const carValuationRowKey = (
  row: Pick<PublicCarMarketRow, 'trim' | 'engine' | 'transmission'>
): string => [row.trim ?? '', row.engine ?? '', row.transmission ?? ''].join('|')

/** Los años del modelo que tienen avisos suficientes para dar un número. */
export const carValuationYears = (market: PublicCarMarketSnapshot): number[] =>
  market.years
    .filter(row => row.n >= CAR_VALUATION_MIN_SAMPLE)
    .map(row => row.year)
    .sort((a, b) => b - a)

export interface CarValuationYearOption {
  year: number
  /** El año tiene avisos propios suficientes; si no, se calcula con los años vecinos. */
  direct: boolean
}

/**
 * Las filas que entran al escalón de años vecinos, con la ventana más chica que junte cinco avisos
 * EN TOTAL: las de muestra propia y las flacas (`thinYears`), todas a `window` años o menos del
 * pedido. Los avisos del propio año pedido, si son menos de cinco, entran también: son los que más
 * se le parecen. Null si ni a tres años se llega a cinco.
 */
function neighbourPool(
  market: PublicCarMarketSnapshot,
  year: number
): { window: number; rows: PublicCarMarketRow[] } | null {
  const seen = new Set<number>()
  // Un año no puede contarse dos veces aunque un snapshot lo traiga en las dos listas.
  const all = [...market.years, ...(market.thinYears ?? [])].filter(row => {
    if (!(row.n > 0) || seen.has(row.year)) return false
    seen.add(row.year)
    return true
  })
  for (const window of CAR_VALUATION_YEAR_WINDOWS) {
    const rows = all.filter(row => Math.abs(row.year - year) <= window)
    if (rows.reduce((sum, row) => sum + row.n, 0) >= CAR_VALUATION_MIN_SAMPLE)
      return { window, rows }
  }
  return null
}

/**
 * Los años que se pueden pedir: los que tienen muestra propia y los que juntan cinco avisos sumando
 * los de hasta tres años a cada lado. `maxYear` corta el futuro (el año que viene todavía se vende
 * como 0 km). Es la misma cuenta que hace el tasador: un año que se ofrece siempre tiene respuesta.
 */
export function carValuationYearOptions(
  market: PublicCarMarketSnapshot,
  maxYear: number = new Date().getUTCFullYear() + 1
): CarValuationYearOption[] {
  const own = new Set(carValuationYears(market))
  const known = [...market.years, ...(market.thinYears ?? [])]
    .filter(row => row.n > 0)
    .map(row => row.year)
  if (!known.length) return []
  const reach = Math.max(...CAR_VALUATION_YEAR_WINDOWS)
  const options: CarValuationYearOption[] = []
  const newest = Math.min(maxYear, Math.max(...known) + reach)
  for (let year = newest; year >= Math.min(...known) - reach; year--) {
    if (own.has(year)) options.push({ year, direct: true })
    else if (neighbourPool(market, year)) options.push({ year, direct: false })
  }
  return options
}

/** Las versiones de ese año con cohorte propia. */
export const carValuationVersions = (
  market: PublicCarMarketSnapshot,
  year: number
): PublicCarMarketRow[] =>
  market.rows.filter(row => row.year === year && row.n >= CAR_VALUATION_MIN_SAMPLE)

/**
 * El precio más cercano entre los que el mercado usa: terminado en 900, 500 o 990. Medido el
 * 2026-09-19: el 60 % de los avisos termina así (900 el 23 %, 500 el 20 %, 990 el 18 %).
 */
export function carMarketPrice(value: number): number {
  if (!(value > 0)) return 0
  const base = Math.floor(value / 1000)
  const candidates: number[] = []
  for (let thousand = base - 1; thousand <= base + 1; thousand++) {
    candidates.push(thousand * 1000 - 100, thousand * 1000 + 500, thousand * 1000 - 10)
  }
  return candidates
    .filter(candidate => candidate > 0)
    .reduce((best, candidate) =>
      Math.abs(candidate - value) < Math.abs(best - value) ||
      (Math.abs(candidate - value) === Math.abs(best - value) && candidate < best)
        ? candidate
        : best
    )
}

/** El factor que lleva la mediana de una fila a los km pedidos, y si hubo que toparlo. */
function kmFactorOf(
  km: number | null,
  kmMedian: number,
  perTenThousand: number | null
): { factor: number; capped: boolean } {
  if (km === null || km < 0 || perTenThousand === null || !(kmMedian > 0))
    return { factor: 1, capped: false }
  const raw = (1 - perTenThousand) ** ((km - kmMedian) / 10_000)
  const factor = Math.min(
    1 + CAR_VALUATION_MAX_KM_ADJUSTMENT,
    Math.max(1 - CAR_VALUATION_MAX_KM_ADJUSTMENT, raw)
  )
  return { factor, capped: factor !== raw }
}

function estimateFromRow(
  basis: 'version' | 'year',
  row: PublicCarMarketRow,
  request: CarValuationRequest,
  perTenThousand: number | null
): CarValuationEstimate {
  const { factor, capped } = kmFactorOf(request.km, row.kmMedian, perTenThousand)
  const low = Math.round(row.p25 * factor)
  const mid = Math.round(row.median * factor)
  const high = Math.round(row.p75 * factor)
  return {
    basis,
    row,
    window: null,
    yearFrom: row.year,
    yearTo: row.year,
    kmFactor: factor,
    kmCapped: capped,
    low,
    mid,
    high,
    suggested: {
      quick: carMarketPrice(low),
      market: carMarketPrice(mid),
      ceiling: carMarketPrice(high),
    },
  }
}

/**
 * El escalón de los años vecinos: cada fila cercana —las de muestra propia y las flacas— se lleva
 * al año pedido (4,7 % por año, a igualdad de km) y a los km pedidos contra SU propio kilometraje
 * típico, y se promedian pesando por cantidad de avisos y cercanía. Medido: 10 % de error con ±1
 * año, 11 % con ±2 y 12 % con ±3, contra 8 % del año con muestra propia.
 *
 * POR QUÉ ENTRAN LOS AÑOS FLACOS. Hasta el 2026-11-30 sólo contaban los años vecinos con cinco
 * avisos, porque era lo único que el snapshot traía. Un modelo con doce avisos repartidos en ocho
 * años no tenía ninguna fila y quedaba sin respuesta: 1 de cada 11 avisos del directorio. No era
 * falta de avisos, era la regla. Sumándolos el tasador contesta el 91 % en vez del 83 %, y con
 * menos error (los del propio año, aunque sean dos, son los que más se parecen al auto pedido).
 */
function estimateFromNeighbours(
  market: PublicCarMarketSnapshot,
  request: CarValuationRequest,
  perTenThousand: number | null
): CarValuationEstimate | null {
  const pool = neighbourPool(market, request.year)
  if (!pool) return null
  const { window, rows: near } = pool
  let weights = 0
  let carriedP25 = 0
  let carriedMedian = 0
  let carriedP75 = 0
  let kmMedian = 0
  let low = 0
  let mid = 0
  let high = 0
  let capped = false
  for (const row of near) {
    const weight = row.n / (1 + Math.abs(row.year - request.year))
    const carry = (1 + CAR_VALUATION_YEAR_STEP) ** (request.year - row.year)
    const km = kmFactorOf(request.km, row.kmMedian, perTenThousand)
    capped ||= km.capped
    weights += weight
    carriedP25 += weight * row.p25 * carry
    carriedMedian += weight * row.median * carry
    carriedP75 += weight * row.p75 * carry
    kmMedian += weight * row.kmMedian
    low += weight * row.p25 * carry * km.factor
    mid += weight * row.median * carry * km.factor
    high += weight * row.p75 * carry * km.factor
  }
  const centre = mid / weights
  const spread = (edge: number): number =>
    centre + (edge / weights - centre) * CAR_VALUATION_NEIGHBOUR_SPREAD
  const lowUsd = Math.round(spread(low))
  const midUsd = Math.round(centre)
  const highUsd = Math.round(spread(high))
  const median = carriedMedian / weights
  return {
    basis: 'years',
    row: {
      year: request.year,
      trim: null,
      engine: null,
      transmission: null,
      n: near.reduce((sum, row) => sum + row.n, 0),
      sellers: near.reduce((sum, row) => sum + row.sellers, 0),
      p25: Math.round(carriedP25 / weights),
      median: Math.round(median),
      p75: Math.round(carriedP75 / weights),
      kmMedian: Math.round(kmMedian / weights),
    },
    window,
    yearFrom: Math.min(...near.map(row => row.year)),
    yearTo: Math.max(...near.map(row => row.year)),
    kmFactor: median > 0 ? centre / median : 1,
    kmCapped: capped,
    low: lowUsd,
    mid: midUsd,
    high: highUsd,
    suggested: {
      quick: carMarketPrice(lowUsd),
      market: carMarketPrice(midUsd),
      ceiling: carMarketPrice(highUsd),
    },
  }
}

/**
 * La escalera del tasador: la versión elegida si tiene muestra, si no el modelo y el año, y si el
 * año no junta cinco avisos, los de los años vecinos sumados y llevados al pedido. Null sólo si ni
 * a tres años de distancia se juntan cinco: ahí la página se abstiene.
 */
export function estimateCarValue(
  market: PublicCarMarketSnapshot,
  coefficients: PublicCarValuation | null,
  request: CarValuationRequest
): CarValuationEstimate | null {
  const perTenThousand = coefficients?.km.value ?? null
  const version = request.rowKey
    ? carValuationVersions(market, request.year).find(
        row => carValuationRowKey(row) === request.rowKey
      )
    : undefined
  if (version) return estimateFromRow('version', version, request, perTenThousand)
  const yearRow = market.years.find(
    row => row.year === request.year && row.n >= CAR_VALUATION_MIN_SAMPLE
  )
  if (yearRow) return estimateFromRow('year', yearRow, request, perTenThousand)
  return estimateFromNeighbours(market, request, perTenThousand)
}

/** El error mediano medido del escalón del que salió una estimación. */
export const carValuationMeasuredError = (estimate: CarValuationEstimate): number =>
  estimate.basis === 'years'
    ? CAR_VALUATION_MEASURED_ERROR[(estimate.window ?? 3) as 1 | 2 | 3]
    : CAR_VALUATION_MEASURED_ERROR.year

/** Cuánto pierde el auto por cada año que pasa, en dólares, sobre el precio estimado. */
export const carValuationYearlyLoss = (mid: number, annualDrop: number | null): number | null =>
  annualDrop === null ? null : Math.round(mid * annualDrop)
