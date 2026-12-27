// /comparativa-tasadores-de-autos-uruguay: los mismos autos y motos pasados por dos tasadores
// gratuitos —el del sitio y Usado Justo (usadojusto.uy)— y de dónde sale cada diferencia.
//
// TODO LO DE ACÁ ES UNA FOTO FECHADA, a propósito. Los números de la otra herramienta son los que
// publicaba en sus páginas por modelo y año el día de la captura (`VALUATION_COMPARISON_DATE`), y
// los nuestros son los que devolvía producción ese mismo día para el mismo auto y los mismos km. No
// hay job que la refresque: su `robots.txt` excluye `/api/` y no se le pide nada ahí, y comparar un
// número de hoy contra uno de ayer no compara nada. Para refrescarla se vuelve a leer a mano y se
// cambia la fecha; el procedimiento está en `docs/app/TASADOR_COMPARATIVA.md`.
//
// TRES REGLAS DE ESTA PÁGINA:
//  * Cada número ajeno lleva la URL de la página donde estaba. Cada número nuestro, el enlace al
//    tasador con los mismos datos, para que cualquiera lo repita.
//  * Lo que decimos de su MÉTODO es lo que publican ellos (su página de fuentes). La prueba sobre
//    16.316 avisos es una reimplementación nuestra de esa descripción, corrida sobre nuestros
//    avisos, y la página lo dice con esas palabras: no es su código ni su muestra.
//  * Se cuenta lo que hace mejor cada uno. Una comparación que sólo le da la razón al que la
//    escribe no le sirve a nadie, y dos de las tres mejoras que salieron de acá son nuestras.
import { PATENTE_2026 } from './carAdvisorFigures'
import { CAR_VALUATION_MEASURED_ERROR, CAR_VALUATION_PATH } from './carsValuation'
import type { FaqItem } from './faqAnswers'
import { MOTO_VALUATION_PATH } from './motoValuation'
import { PATENTE_CALCULATOR_PATH } from './patenteCalculator'

export const VALUATION_COMPARISON_PATH = '/comparativa-tasadores-de-autos-uruguay'
/** El día en que se leyeron las dos herramientas. */
export const VALUATION_COMPARISON_DATE = '2026-11-30'

export const VALUATION_REFERENCE = Object.freeze({
  name: 'Usado Justo',
  url: 'https://usadojusto.uy/',
  methodUrl: 'https://usadojusto.uy/fuentes',
  /** Lo que su página de fuentes dice del precio, citado. */
  methodQuote:
    'Leemos las publicaciones de MercadoLibre Uruguay del modelo […] de un año antes a un año después (se amplía a tres si hay pocas) […]. Calculamos cuánto baja el precio por kilómetro y por año de antigüedad, y estimamos el precio de tu auto. El rango justo es donde cae la mitad central de las publicaciones comparables.',
  verdictQuote: 'Más de 8% por encima es "caro" y más de 8% por debajo, "oportunidad".',
  patenteQuote:
    'Tasas del Texto Ordenado del SUCIVE 2026 sobre el valor de mercado sin IVA: 4,5% los usados, 5% los 0 km',
  /** Con qué dólar pasa el valor a pesos para la patente (el de mercado de ese día). */
  usdUyu: 41.9,
})

// ── Los doce autos ───────────────────────────────────────────────────────────────────────────

export interface ValuationComparisonCar {
  /** El modelo como lo nombra nuestro directorio (`marketSlug`). */
  slug: string
  name: string
  year: number
  /** Los km «típicos» de su página para ese año: los mismos se le pasaron a nuestro tasador. */
  km: number
  reference: {
    /** La página pública de donde sale la fila. */
    url: string
    low: number
    high: number
    /** «Calculado con N publicaciones». */
    adverts: number
    /** Patente pagando el año en enero, como la muestra. */
    patenteUpfrontUyu: number
    /** Costo por mes con 1.000 km mensuales, como lo muestra (incluye seguro y depreciación). */
    monthlyUyu: number
  }
  ours: {
    low: number
    mid: number
    high: number
    /** Avisos limpios del mismo modelo y año. */
    adverts: number
    /** Avisos del modelo en el directorio, de todos los años. */
    modelAdverts: number
    /** Patente del año sin bonificaciones. */
    patenteUyu: number
    /** Lo que sale del bolsillo por mes: combustible, patente, SOA y mantenimiento. */
    monthlyCashUyu: number
    /** Lo mismo más la pérdida de valor. */
    monthlyUyu: number
  }
}

const car = (
  slug: string,
  name: string,
  year: number,
  km: number,
  reference: [low: number, high: number, adverts: number, patenteUpfront: number, monthly: number],
  ours: [
    low: number,
    mid: number,
    high: number,
    adverts: number,
    modelAdverts: number,
    patente: number,
    monthlyCash: number,
    annual: number,
  ]
): ValuationComparisonCar => ({
  slug,
  name,
  year,
  km,
  reference: {
    url: `${VALUATION_REFERENCE.url}precio/${slug}-${year}`,
    low: reference[0],
    high: reference[1],
    adverts: reference[2],
    patenteUpfrontUyu: reference[3],
    monthlyUyu: reference[4],
  },
  ours: {
    low: ours[0],
    mid: ours[1],
    high: ours[2],
    adverts: ours[3],
    modelAdverts: ours[4],
    patenteUyu: ours[5],
    monthlyCashUyu: ours[6],
    monthlyUyu: Math.round(ours[7] / 12),
  },
})

/**
 * Doce modelos de los más publicados, de 2010 a 2021, elegidos antes de mirar los resultados.
 * Ordenados del que menos se diferencia al que más.
 */
// prettier-ignore
export const VALUATION_COMPARISON_CARS: readonly ValuationComparisonCar[] = Object.freeze([
  car('peugeot-208', 'Peugeot 208', 2019, 98_000, [10_200, 12_100, 66, 14_000, 14_600], [10_391, 11_142, 12_094, 44, 490, 20_971, 11_603, 167_243]),
  car('renault-kwid', 'Renault Kwid', 2020, 82_000, [8_800, 10_000, 96, 11_600, 13_300], [8_900, 9_390, 10_293, 40, 294, 17_674, 9_773, 131_442]),
  car('chevrolet-tracker', 'Chevrolet Tracker', 2021, 87_000, [16_400, 19_100, 59, 21_800, 19_400], [15_774, 17_847, 19_345, 47, 202, 33_591, 14_148, 228_848]),
  car('suzuki-alto', 'Suzuki Alto', 2018, 85_000, [7_500, 9_000, 31, 10_200, 13_200], [7_005, 8_147, 8_540, 11, 132, 15_334, 9_803, 137_780]),
  car('hyundai-hb20', 'Hyundai HB20', 2019, 103_000, [10_700, 12_500, 34, 14_400, 14_700], [10_302, 11_447, 11_820, 14, 316, 21_545, 10_820, 149_505]),
  car('volkswagen-gol', 'Volkswagen Gol', 2015, 118_000, [10_000, 10_900, 50, 12_900, 13_200], [9_891, 10_598, 11_607, 25, 488, 19_947, 11_135, 151_823]),
  car('fiat-uno', 'Fiat Uno', 2016, 120_000, [7_900, 8_900, 83, 10_400, 12_200], [7_947, 8_521, 8_927, 50, 236, 16_038, 10_159, 143_326]),
  car('chevrolet-onix', 'Chevrolet Onix', 2019, 90_000, [10_600, 12_200, 113, 14_100, 14_500], [10_091, 10_953, 11_810, 47, 653, 20_615, 10_865, 151_955]),
  car('renault-duster', 'Renault Duster', 2017, 150_000, [9_500, 10_500, 21, 12_400, 14_300], [9_475, 10_484, 10_883, 13, 152, 19_733, 12_072, 173_420]),
  car('chevrolet-celta', 'Chevrolet Celta', 2010, 140_000, [6_300, 7_800, 23, 8_600, 12_200], [6_358, 6_581, 7_687, 12, 145, 12_387, 10_048, 137_115]),
  car('toyota-corolla', 'Toyota Corolla', 2016, 182_000, [14_600, 15_800, 12, 18_700, 14_900], [14_103, 14_103, 15_027, 7, 123, 26_544, 12_957, 206_893]),
  car('toyota-hilux', 'Toyota Hilux', 2019, 238_000, [30_900, 45_600, 34, 47_100, 29_200], [30_762, 43_669, 48_229, 11, 304, 82_192, 15_773, 324_679]),
])

/** El centro de su rango: su página publica el rango, no el número del medio. */
export const valuationReferenceCentre = (row: ValuationComparisonCar): number =>
  (row.reference.low + row.reference.high) / 2

/** Nuestro centro contra el centro de su rango: 0,02 = el nuestro es 2 % más alto. */
export const valuationCentreGap = (row: ValuationComparisonCar): number =>
  row.ours.mid / valuationReferenceCentre(row) - 1

/** Nuestra patente pagando el año en enero (20 % de bonificación), para comparar con la suya. */
export const valuationOursPatenteUpfront = (row: ValuationComparisonCar): number =>
  Math.round(row.ours.patenteUyu * (1 - PATENTE_2026.payYearBonus))

/** El mismo auto en nuestro tasador, para que cualquiera repita la consulta. */
export const valuationCarQuery = (row: ValuationComparisonCar): Record<string, string> => ({
  modelo: row.slug,
  anio: String(row.year),
  km: String(row.km),
})

export interface ValuationComparisonSummary {
  cars: number
  /** Mediana de |nuestro centro / su centro − 1|. */
  medianGap: number
  within2: number
  within5: number
  /** La mayor diferencia y de qué auto es. */
  widest: { name: string; gap: number }
  /** Cuánto más da nuestra patente que la suya, mediana (contado contra contado). */
  patenteGap: number
}

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = (sorted.length - 1) / 2
  return (sorted[Math.floor(middle)]! + sorted[Math.ceil(middle)]!) / 2
}

export function valuationComparisonSummary(
  rows: readonly ValuationComparisonCar[] = VALUATION_COMPARISON_CARS
): ValuationComparisonSummary {
  const gaps = rows.map(row => ({ name: `${row.name} ${row.year}`, gap: valuationCentreGap(row) }))
  const widest = gaps.reduce((worst, item) =>
    Math.abs(item.gap) > Math.abs(worst.gap) ? item : worst
  )
  return {
    cars: rows.length,
    medianGap: median(gaps.map(item => Math.abs(item.gap))),
    within2: gaps.filter(item => Math.abs(item.gap) <= 0.02).length,
    within5: gaps.filter(item => Math.abs(item.gap) <= 0.05).length,
    widest,
    patenteGap: median(
      rows.map(row => valuationOursPatenteUpfront(row) / row.reference.patenteUpfrontUyu - 1)
    ),
  }
}

// ── La prueba sobre los avisos ───────────────────────────────────────────────────────────────

/**
 * Los dos MÉTODOS medidos sobre los mismos avisos del directorio (2026-11-30): cada aviso limpio se
 * tasa con todos los demás y se compara contra lo que pide. «Regresión» es nuestra reimplementación
 * de lo que describe su página de fuentes (avisos del modelo de un año antes a uno después, tres si
 * hay menos de ocho; precio contra kilómetros y año por mínimos cuadrados; rango = cuartiles de los
 * residuos). «Limpio» es el filtro del snapshot de mercado: precio en dólares leído y no deducido,
 * kilómetros creíbles y sin deuda, choque ni financiación declarados. El guion está descrito en
 * `docs/app/TASADOR_COMPARATIVA.md`.
 */
export const VALUATION_BACKTEST = Object.freeze({
  measuredOn: '2026-11-30',
  /** Avisos limpios, con km creíbles y de 2000 en adelante. */
  adverts: 16_316,
  /** Los que los dos métodos alcanzan: ahí se compara el error. */
  common: 10_982,
  cohort: {
    /** Mediana del año propio llevada a los km: el tasador hasta el 2026-11-30. */
    error: CAR_VALUATION_MEASURED_ERROR.year,
    coverage: 0.673,
    /** Con la versión elegida cuando tiene muestra. */
    errorWithVersion: 0.076,
    /** Sin corregir por km. */
    errorWithoutKm: 0.087,
  },
  regression: {
    /** Sobre los mismos avisos que alcanza la cohorte. */
    error: 0.082,
    coverage: 0.905,
    /** En los avisos donde la cohorte se abstenía. */
    errorWhereCohortAbstains: 0.111,
    /** Veces que la recta dio un precio imposible (cero o negativo). */
    broken: 6,
    reached: 14_773,
    /** La misma regresión sobre el logaritmo del precio: ni una rota. */
    errorLog: 0.081,
  },
  /**
   * Con el escalón de años vecinos que salió de esta comparación, ya sumando los años flacos.
   * Alcanza exactamente a los mismos avisos que la regresión: los dos piden cinco avisos del modelo
   * a tres años o menos.
   */
  ladder: {
    coverage: 0.905,
    /** El error del escalón nuevo, en los avisos donde la cohorte se abstenía. */
    errorWhereCohortAbstained: 0.101,
    steps: [
      { label: 'Mismo año', share: 0.673, error: CAR_VALUATION_MEASURED_ERROR.year },
      { label: 'Años vecinos, a uno', share: 0.173, error: CAR_VALUATION_MEASURED_ERROR[1] },
      { label: 'Años vecinos, a dos', share: 0.04, error: CAR_VALUATION_MEASURED_ERROR[2] },
      { label: 'Años vecinos, a tres', share: 0.02, error: CAR_VALUATION_MEASURED_ERROR[3] },
    ],
  },
  /** Cuánto importa mirar los km: error en los avisos a más de 50.000 km del típico de su año. */
  farKm: { adverts: 1_836, errorWithoutKm: 0.13, errorWithKm: 0.1 },
  /**
   * Qué dice cada regla de veredicto sobre los mismos avisos reales (cada uno contra los demás).
   * La nuestra, ya mirando los km; la suya, aplicada al rango de la regresión reimplementada.
   */
  verdicts: {
    adverts: 10_983,
    ours: { fair: 0.332, mild: 0.429, far: 0.238 },
    reference: { fair: 0.788, outside: 0.212 },
  },
  /** Avisos del catálogo que no entran en ningún cálculo nuestro, y por qué. */
  setAside: { adverts: 1_747, of: 19_144 },
  /**
   * Por qué quedan avisos sin respuesta (sobre los 19.142 vigentes, con la escalera completa): no
   * es que falten avisos por leer. De Mercado Libre se leyeron 16.283 de los 16.825 que informa.
   */
  unanswered: {
    of: 19_142,
    /** Modelos con menos de cinco avisos en total: ahí abstenerse es lo correcto. */
    tinyModels: { adverts: 982, models: 541 },
    mercadoLibre: { read: 16_283, reported: 16_825 },
  },
})

// ── La patente, contra lo que cobra el SUCIVE ───────────────────────────────────────────────

/**
 * El caso que prueba cómo trata el IVA el SUCIVE: el MISMO auto, el año en que fue 0 km y dos
 * años después. Lo publicó su dueño copiando lo que muestra la consulta del SUCIVE, y las dos
 * cuentas cierran al peso.
 */
export const VALUATION_PATENTE_PROOF = Object.freeze({
  car: 'Suzuki Celerio comprado 0 km en 2024',
  sourceUrl: 'https://www.reddit.com/r/uruguay/comments/1q7u7go/patente_2026_para_dummies/',
  sourceLabel: 'hilo «Patente 2026 para dummies» en r/uruguay, 9 de enero de 2026',
  asNew: { exercise: 2024, taxableUyu: 622_394, patenteUyu: 25_508 },
  asUsed: { exercise: 2026, taxableUyu: 598_111, patenteUyu: 26_915, upfrontUyu: 21_532 },
  /** El valor imponible de 2026 en dólares, al dólar del art. 8. */
  taxableUsd: 14_300,
  /** Lo que da cada calculadora para un Celerio 2024 con los avisos de hoy (patente del año). */
  ours: { medianUsd: 12_240, adverts: 18, patenteUyu: 23_038 },
  reference: {
    url: 'https://usadojusto.uy/precio/suzuki-celerio-2024',
    low: 11_900,
    high: 12_700,
    upfrontUyu: 15_200,
    patenteUyu: 19_000,
  },
})

/** Otros dos valores imponibles publicados por sus dueños en el hilo «Patente 2026». */
export const VALUATION_PATENTE_CASES = Object.freeze([
  {
    car: 'Chevrolet Onix HB 1.0T 2025',
    stated: 'patente 2026 sin descuentos $\u00A040.467',
    taxableUsd: 21_500,
    askingUsd: 18_900,
    askingNote: 'mediana de 7 avisos Premier 1.0T automático 2025',
  },
  {
    car: 'Kia Rio 2018 AT Plus sedán',
    stated: 'aforo 2026 $\u00A0719.000, patente con 20\u00A0% de descuento $\u00A025.900',
    taxableUsd: 17_190,
    askingUsd: null,
    askingNote: 'no hay cinco avisos de esa versión para comparar',
  },
])
export const VALUATION_PATENTE_CASES_URL =
  'https://www.reddit.com/r/uruguay/comments/1q7hd92/patente_2026/'

/**
 * Cuánto por encima de lo que se pide hoy quedó el valor imponible del SUCIVE, en los casos
 * confirmados que tienen avisos de la misma versión para comparar. Es lo que le falta a cualquier
 * patente estimada con avisos: la calculadora lo avisa con estos dos números y no lo corrige, porque
 * dos casos no alcanzan para fijar un porcentaje.
 */
export function valuationAforoGap(): { low: number; high: number; cases: number } {
  const gaps = [
    VALUATION_PATENTE_PROOF.taxableUsd / VALUATION_PATENTE_PROOF.ours.medianUsd - 1,
    ...VALUATION_PATENTE_CASES.flatMap(item =>
      item.askingUsd ? [item.taxableUsd / item.askingUsd - 1] : []
    ),
  ]
  return { low: Math.min(...gaps), high: Math.max(...gaps), cases: gaps.length }
}

// ── El costo de tenerlo, renglón por renglón ────────────────────────────────────────────────

export interface ValuationCostLine {
  label: string
  referenceUyu: number
  oursUyu: number
  note: string
}

/** Chevrolet Onix 2019, 1.000 km por mes, en pesos por mes, como lo mostraba cada página. */
export const VALUATION_COST_LINES: readonly ValuationCostLine[] = Object.freeze([
  {
    label: 'Combustible',
    referenceUyu: 5_700,
    oursUyu: 5_698,
    note: 'Igual: los dos usan 6,3 L/100 km para el modelo y el precio de ANCAP del día.',
  },
  {
    label: 'Patente',
    referenceUyu: 1_300,
    oursUyu: 1_718,
    note: 'La suya, sobre el valor sin IVA y con el 10\u00A0% por pagar en fecha; la nuestra, sobre el valor entero y sin bonificar.',
  },
  {
    label: 'Seguro',
    referenceUyu: 2_100,
    oursUyu: 603,
    note: 'Ellos estiman un todo riesgo (4\u00A0% del valor, mínimo $\u00A025.000 al año). La cifra nuestra es la de arranque, con sólo el obligatorio (SOA); desde diciembre se puede sumar terceros o todo riesgo con lo que declaran avisos uruguayos.',
  },
  {
    label: 'Service y mantenimiento',
    referenceUyu: 2_200,
    oursUyu: 2_846,
    note: 'Dos supuestos distintos: el suyo, US$\u00A0180 cada 10.000 km más US$\u00A00,025 por km; el nuestro, un fijo anual más un tanto por km que sube con el precio de los repuestos del modelo.',
  },
  {
    label: 'Pérdida de valor',
    referenceUyu: 3_200,
    oursUyu: 1_798,
    note: 'Ellos aplican una curva general por antigüedad (de 15\u00A0% a 5\u00A0% anual); nosotros, la caída medida de ESE modelo en los avisos.',
  },
])

export const VALUATION_COST_TOTALS = Object.freeze({
  referenceUyu: 14_500,
  oursUyu: 12_663,
  oursCashUyu: 10_865,
})

// ── Las motos ────────────────────────────────────────────────────────────────────────────────

export interface ValuationComparisonMoto {
  /** `marca` y `modelo` como los pide nuestro tasador de motos. */
  brand: string
  model: string
  name: string
  year: number
  km: number
  reference: {
    url: string
    /** Mediana publicada de ese año y avisos de ese año en su página. */
    median: number
    low: number | null
    high: number | null
    adverts: number
    /** Avisos del modelo, de todos los años. */
    modelAdverts: number
  }
  ours: {
    low: number
    mid: number
    high: number
    adverts: number
    /** De qué escalón salió: el modelo, o la marca y la cilindrada. */
    step: 'modelo' | 'marca-cilindrada'
    /** El centro que daba ANTES de pesar los años cercanos, si cambió de forma visible. */
    midBefore: number | null
  }
}

const moto = (
  brand: string,
  model: string,
  page: string,
  name: string,
  year: number,
  km: number,
  reference: [median: number, low: number | null, high: number | null, n: number, model: number],
  ours: [low: number, mid: number, high: number, n: number, step: 'modelo' | 'marca-cilindrada'],
  midBefore: number | null = null
): ValuationComparisonMoto => ({
  brand,
  model,
  name,
  year,
  km,
  reference: {
    url: `${VALUATION_REFERENCE.url}moto/${page}`,
    median: reference[0],
    low: reference[1],
    high: reference[2],
    adverts: reference[3],
    modelAdverts: reference[4],
  },
  ours: { low: ours[0], mid: ours[1], high: ours[2], adverts: ours[3], step: ours[4], midBefore },
})

/**
 * Las motos de su portada que nuestro catálogo también tiene. Acá las dos herramientas trabajan con
 * tres o cuatro avisos por año: se muestran para que se vea el tamaño de la muestra, no para sacar
 * un promedio. Los números nuestros son los del cálculo que quedó después de esta comparación
 * (los años cercanos pesan más), sobre el catálogo del día de la captura, para que quien repita la
 * consulta vea lo mismo. La fila de la Yamaha FZ es la que nos hizo cambiarlo: lleva también lo que
 * daba antes.
 */
// prettier-ignore
export const VALUATION_COMPARISON_MOTOS: readonly ValuationComparisonMoto[] = Object.freeze([
  moto('yamaha', 'ybr-125', 'yamaha-ybr-125', 'Yamaha YBR 125', 2024, 8_000, [1_800, 1_700, 1_900, 4, 11], [1_665, 1_710, 1_834, 7, 'modelo']),
  moto('honda', 'xre-300', 'honda-xre-300', 'Honda XRE 300', 2019, 29_000, [6_500, 5_900, 7_000, 3, 5], [5_826, 6_353, 6_651, 5, 'modelo']),
  moto('royal-enfield', 'classic-350', 'royal-enfield-classic-350', 'Royal Enfield Classic 350', 2022, 9_000, [4_900, 4_900, 5_000, 3, 3], [4_900, 5_054, 5_149, 5, 'modelo']),
  moto('honda', 'tornado-250', 'honda-tornado-250', 'Honda Tornado 250', 2017, 44_000, [5_000, 4_800, 6_500, 3, 8], [4_327, 4_784, 5_386, 10, 'marca-cilindrada']),
  moto('honda', 'cb-190', 'honda-cb-190', 'Honda CB 190', 2018, 20_000, [3_000, 2_900, 3_100, 3, 7], [3_016, 3_160, 3_610, 7, 'marca-cilindrada']),
  moto('ktm', 'duke-200', 'ktm-duke-200', 'KTM Duke 200', 2025, 3_000, [4_500, 4_500, 4_700, 3, 8], [4_703, 4_941, 4_967, 7, 'modelo']),
  moto('zanella', 'sapucai-125', 'zanella-sapucai-125', 'Zanella Sapucai 125', 2025, 2_000, [1_000, 800, 1_000, 3, 6], [930, 1_091, 1_175, 6, 'modelo']),
  moto('yamaha', 'fz', 'yamaha-fz', 'Yamaha FZ', 2014, 39_000, [1_600, 1_500, 1_800, 4, 13], [1_879, 1_972, 2_547, 8, 'modelo'], 2_759),
])

export const valuationMotoGap = (row: ValuationComparisonMoto): number =>
  row.ours.mid / row.reference.median - 1

export const valuationMotoQuery = (row: ValuationComparisonMoto): Record<string, string> => ({
  marca: row.brand,
  modelo: row.model,
  anio: String(row.year),
  km: String(row.km),
})

/** El error del tasador de motos antes y después de pesar los años cercanos (1.185 avisos). */
export const VALUATION_MOTO_CHANGE = Object.freeze({
  adverts: 1_185,
  model: { before: 0.118, after: 0.116 },
  brand: { before: 0.161, after: 0.146 },
  brandAllYears: { before: 0.189, after: 0.153 },
})

// ── Las diferencias, una por una ─────────────────────────────────────────────────────────────

export interface ValuationDifference {
  id: string
  topic: string
  ours: string
  reference: string
  /** Qué cambia para quien usa la herramienta. */
  effect: string
}

export const VALUATION_DIFFERENCES: readonly ValuationDifference[] = Object.freeze([
  {
    id: 'muestra',
    topic: 'De dónde salen los avisos',
    ours: 'Mercado Libre, Facebook Marketplace y ocho webs de automotoras y clasificados, leídas todos los días y cada hora las novedades. Un mismo auto en dos fuentes cuenta una vez.',
    reference:
      'Mercado Libre y los catálogos de Car One y Shopping de Autos, leídos cuando alguien consulta; las páginas por modelo se guardan entre 24 horas y 7 días.',
    effect:
      'Más fuentes dan más avisos por año. Leer al consultar da el dato de ese minuto, pero sólo de lo que entra en esa lectura.',
  },
  {
    id: 'comparables',
    topic: 'Contra qué se compara',
    ours: 'Los avisos del mismo modelo y año (o de la misma versión, motor y caja, si la elegís y junta cinco). Si el año no alcanza, los años vecinos llevados al tuyo.',
    reference:
      'Los avisos del modelo de un año antes a un año después, o tres si hay pocos, todos juntos en una regresión.',
    effect:
      'Juntar años da respuesta para casi cualquier auto; separar por año y versión es más fino donde hay muestra.',
  },
  {
    id: 'calculo',
    topic: 'Cómo se llega al número',
    ours: 'La mediana de esos avisos, corregida por tus km con lo que el mercado entero dice que pesan 10.000 km (1,5\u00A0%, medido en 391 grupos de modelo y año). La corrección nunca pasa del 25\u00A0%.',
    reference:
      'Una recta por modelo: cuánto baja el precio por km y por año, calculada con los avisos de ese modelo.',
    effect:
      'Una recta por modelo se adapta a cada uno, pero con pocos avisos se tuerce: en su página del Corolla 2016 (12 avisos) cada año de antigüedad restaba US$\u00A02.100, y en la del Hilux 2019 el rango iba de US$\u00A030.900 a 45.600.',
  },
  {
    id: 'limpios',
    topic: 'Qué avisos se apartan',
    ours: 'Los que DECLARAN deuda, choque, problemas de papeles o chapa extranjera en el título o en la descripción, los de moneda dudosa y los de precio imposible para ese auto. Se ven en el directorio, marcados, pero no entran en ninguna mediana.',
    reference: 'Anticipos, precios en cuotas y errores de carga.',
    effect:
      'El 29 de noviembre, el primero de su lista de Onix «más convenientes» era un 2025 con 6.000 km a US$\u00A06.900, «50\u00A0% abajo de lo típico». Es el mismo aviso que en nuestro directorio está marcado: su descripción dice que está chocado.',
  },
  {
    id: 'veredicto',
    topic: 'Cuándo dice «caro»',
    ours: 'Cinco escalones contra el precio esperable para el año y los km: hasta 5\u00A0% es «en precio», hasta 15\u00A0% «por encima» o «por debajo», y más, «muy».',
    reference:
      'Tres: dentro del rango central es justo; más de 8\u00A0% por fuera, caro u oportunidad.',
    effect:
      'La nuestra es más exigente: de los avisos reales, 1 de cada 3 queda «en precio»; con la suya, casi 4 de cada 5. Ninguna está mal: miden cosas distintas.',
  },
  {
    id: 'patente',
    topic: 'La patente de un usado',
    ours: '4,5\u00A0% del valor de mercado ENTERO, al dólar fijo del Texto Ordenado ($\u00A041,826), con el mínimo y las bandas por año.',
    reference: '4,5\u00A0% del valor SIN IVA, al dólar del día.',
    effect:
      'La nuestra da cerca de una quinta parte más. El SUCIVE cobra sobre el valor entero (ver el caso más abajo), y aun así las dos quedan cortas: el aforo oficial suele estar por encima de lo que se pide hoy.',
  },
  {
    id: 'motos-patente',
    topic: 'La patente de una moto chica',
    ours: 'Sin número: por debajo de 500 cc no hay fórmula nacional y cada intendencia cobra distinto. El renglón queda vacío, con su motivo.',
    reference:
      'La aproxima con 3\u00A0% del valor sin IVA, mínimo $\u00A01.000 al año, y avisa que es aproximada.',
    effect:
      'Un número aproximado sirve para hacerse una idea; uno vacío no confunde. En un hilo de r/uruguay de enero de 2026, una 125 cc de 2020 pagaba $\u00A01.811 con descuento, y otra persona contaba que una moto del mismo año y cilindrada que la suya pagaba la mitad.',
  },
  {
    id: 'seguro',
    topic: 'El seguro',
    ours: 'Arranca con el obligatorio (SOA), con la prima promedio que publica el Banco Central. En un auto podés sumar terceros o triple, o todo riesgo, con la mediana y el rango que declaran avisos uruguayos, o escribir tu cotización. En una moto, el voluntario lo escribís vos.',
    reference: 'SOA, terceros o todo riesgo, estimados como un porcentaje del valor.',
    effect:
      'Su total mensual arranca con un seguro voluntario y el nuestro no: por eso da más. Para comparar, elegí la misma cobertura en los dos o poné tu cotización real.',
  },
])

// ── Qué hace mejor cada uno ──────────────────────────────────────────────────────────────────

export const VALUATION_REFERENCE_STRENGTHS: readonly string[] = Object.freeze([
  'Contestaba casi siempre cuando el nuestro no: su método, reimplementado sobre nuestros avisos, daba número para el 91\u00A0% de ellos, y nuestro tasador, hasta el 30 de noviembre, para el 67\u00A0%. Fue lo que nos hizo cambiarlo.',
  'Tiene una página fija por modelo y año, con el rango, la patente y el costo por mes ya calculados: se llega con un enlace, sin llenar nada.',
  'Estima el seguro voluntario por cobertura para cualquier auto, desde el arranque. Es un porcentaje y no una cotización, y lo dice. El nuestro hay que elegirlo, y sólo aparece si hay avisos suficientes que lo declaren.',
  'Compara cada usado con el 0 km del mismo modelo.',
  'Lee Mercado Libre en el momento de la consulta.',
])

export const VALUATION_OURS_STRENGTHS: readonly string[] = Object.freeze([
  'Diez fuentes en vez de tres, y cada aviso con su ficha: los comparables se pueden abrir uno por uno.',
  'Aparta los avisos que declaran deuda, choque o problemas de papeles: uno de cada once del catálogo.',
  'Deja elegir la versión, el motor y la caja cuando hay avisos suficientes. Pesa: un Onix 2025 Premier automático se pide 38\u00A0% más que un LS manual del mismo año.',
  'Publica su margen de error, medido sobre los propios avisos, al lado de cada resultado.',
  'La patente sigue el Texto Ordenado del SUCIVE: el valor entero, el dólar fijo, el mínimo y las bandas de los autos viejos.',
  'La pérdida de valor es la medida de ese modelo, no una curva general.',
])

// ── Lo que cambiamos después de comparar ────────────────────────────────────────────────────

export interface ValuationImprovement {
  id: string
  title: string
  before: string
  after: string
  measured: string
}

export const VALUATION_IMPROVEMENTS: readonly ValuationImprovement[] = Object.freeze([
  {
    id: 'anios-vecinos',
    title: 'Un año sin avisos ya no deja sin respuesta',
    before:
      'Si el año pedido tenía menos de cinco avisos, el tasador no daba número. Pasaba con 1 de cada 3 avisos del directorio, y no porque faltaran avisos: un modelo con doce repartidos en ocho años no juntaba cinco en ninguno.',
    after:
      'Suma los avisos de los años vecinos (a uno, dos o tres de distancia, lo primero que junte cinco), llevados al año pedido, y dice cuáles usó y con qué margen.',
    measured:
      'Pasa de contestar el 67\u00A0% al 91\u00A0% de los casos, lo mismo que alcanza el otro método. El margen medido sube de 8\u00A0% con el año propio a 10\u00A0%, 11\u00A0% y 12\u00A0% según la distancia, y la página lo muestra.',
  },
  {
    id: 'veredicto-km',
    title: 'El veredicto mira los kilómetros',
    before:
      'La etiqueta («por debajo del mercado», «en precio»…) comparaba contra la mediana del año, sin los km. Un auto con 80.000 km más que sus pares salía como ganga.',
    after:
      'Cuando los km se saben y son creíbles, la etiqueta va contra el precio esperable para esos km: el mismo número que ya mostrábamos debajo.',
    measured:
      'En los avisos a más de 50.000 km del kilometraje típico de su año, la mediana sin corregir se equivoca 13\u00A0%; corregida, 10\u00A0%.',
  },
  {
    id: 'motos-anios',
    title: 'En motos, los avisos del año pedido pesan más',
    before:
      'Con pocos avisos se juntaban todos los años del modelo con el mismo peso. Una Yamaha FZ 2014 salía en US$\u00A02.759 con dos avisos reales de 2014 a US$\u00A01.750 y 2.100.',
    after:
      'Cada comparable pesa según cuán cerca está su año: el del mismo año vale 1; a un año, la mitad; a tres, un cuarto.',
    measured:
      'El error del escalón de marca y cilindrada baja de 16\u00A0% a 15\u00A0%, y de 19\u00A0% a 15\u00A0% cuando hay que juntar todos los años.',
  },
])

/** Lo que queda por hacer del lado nuestro, dicho como pendiente y no como promesa con fecha. */
export const VALUATION_PENDING: readonly string[] = Object.freeze([
  'La patente estimada queda corta: el aforo oficial se fija con una tabla de valores de hace más de un año y suele estar por encima de lo que se pide hoy. En los dos casos confirmados que tienen avisos comparables, entre 14\u00A0% y 17\u00A0% más. La calculadora ahora lo avisa; no lo corrige con un porcentaje porque dos casos no alcanzan para fijar uno.',
  'El seguro voluntario de un auto sale de lo que declaran los avisos, no de un tarifario: no distingue conductor, zona ni deducible. En motos todavía no lo estimamos.',
  'No tenemos una página por modelo y año: el tasador pide llenar el formulario.',
  'En motos, el margen sigue siendo de 12\u00A0% a 15\u00A0%: hay 1.200 avisos repartidos en cientos de modelos.',
])

export const VALUATION_COMPARISON_FAQ: readonly FaqItem[] = Object.freeze([
  {
    id: 'cual-usar',
    question: '¿Cuál de los dos tasadores conviene usar?',
    answer:
      'Para el precio, cualquiera de los dos: en doce autos probados con los mismos kilómetros, el centro de los dos rangos quedó a menos de 2\u00A0% en siete y a menos de 5\u00A0% en nueve. Si te dan parecido, ese es el precio que se pide. Si te dan distinto, casi siempre es un modelo con pocos avisos o con versiones muy distintas (una Hilux 4x2 y una 4x4), y ahí conviene mirar los avisos uno por uno.',
  },
  {
    id: 'por-que-distinto',
    question: '¿Por qué dos tasadores dan precios distintos para el mismo auto?',
    answer:
      'Porque no miran los mismos avisos ni hacen la misma cuenta. Uno junta los avisos del modelo de varios años y traza una recta; el otro toma los del mismo año y versión y corrige por kilómetros. Con muchos avisos llegan casi al mismo número; con pocos, la diferencia crece. Los dos parten de precios pedidos, no de ventas cerradas.',
  },
  {
    id: 'patente-cual',
    question: '¿Qué calculadora de patente acierta más?',
    answer:
      'La que aplica 4,5\u00A0% sobre el valor entero. Aun así, cualquier calculadora que parta de los avisos queda corta, porque el aforo oficial suele estar por encima de lo que se pide hoy.\n' +
      'El SUCIVE le saca el IVA al valor sólo cuando el auto es 0 km. Es lo que pasó con un Celerio comprado en 2024:\n' +
      '- En 2024: pagó 5\u00A0% sobre su valor sin IVA.\n' +
      '- En 2026, ya usado: pagó exactamente 4,5\u00A0% de su valor imponible completo.\n' +
      'El número exacto está en la consulta del SUCIVE, con matrícula y padrón.',
  },
  {
    id: 'precio-real',
    question: '¿Estos números son el precio al que se vende un auto?',
    answer:
      'No. Las dos herramientas trabajan con precios publicados. Lo que se termina pagando suele ser menos: de los avisos del directorio que vimos cambiar de precio, la mayoría bajó. Y una automotora que te toma el auto ofrece menos que el precio de sus propios avisos.',
  },
  {
    id: 'actualizacion',
    question: '¿Cada cuánto se actualiza esta comparación?',
    answer:
      'No se actualiza sola. Es una foto del 30 de noviembre de 2026: los números de cada herramienta son los que mostraba ese día para el mismo auto. Los precios de los avisos cambian todas las semanas, así que hoy los dos tasadores pueden dar otra cosa; lo que no cambia de un día para otro es el método de cada uno.',
  },
  {
    id: 'replica',
    question: 'Soy de Usado Justo y veo algo mal. ¿Cómo lo corrijo?',
    answer:
      'Escribinos por el buzón del sitio, al pie de cualquier página. Cada número de la otra herramienta tiene al lado el enlace a la página de donde se tomó: si alguno está mal copiado o cambió el método, lo corregimos y lo anotamos con su fecha.',
  },
])

/** Los enlaces a las tres herramientas del sitio que la página compara. */
export const VALUATION_COMPARISON_TOOLS = Object.freeze([
  { to: CAR_VALUATION_PATH, label: 'Tasador de autos usados' },
  { to: MOTO_VALUATION_PATH, label: 'Tasador de motos usadas' },
  { to: PATENTE_CALCULATOR_PATH, label: 'Calculadora de patente' },
])
