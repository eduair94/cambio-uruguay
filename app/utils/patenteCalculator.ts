// La calculadora de /calculadora-de-patente-uruguay y el desglose de patente de los dos tasadores.
//
// La FÓRMULA es pública y es la del Texto Ordenado del SUCIVE (las cifras viven en
// `carAdvisorFigures.ts#PATENTE_2026`, leídas del PDF; acá no se repite ninguna). Lo que NO es
// público es el valor sobre el que se aplica: el aforo de cada vehículo lo fija el SUCIVE y sólo se
// ve por matrícula. Por eso la calculadora tiene dos entradas y las dos dicen qué son:
//
//   * «sé el valor»: la persona escribe el valor de aforo (o el de la factura de un 0 km) y lo que
//     sale es la fórmula, exacta;
//   * «no lo sé»: se usa lo que se PIDE hoy por ese modelo y año en los avisos, y lo que sale es
//     una estimación — el aforo oficial es un promedio de valores de comercialización que el
//     Congreso de Intendentes aprueba una vez por año, y puede quedar arriba o abajo del mercado
//     de hoy. La página lo dice al lado del número.
//
// TRES COSAS QUE UNA CUENTA RÁPIDA SE SALTEA (y que cambian el resultado):
//   * El «sin IVA» NO es para todos. El art. 2.1 lo escribe para los 0 km y para los eléctricos;
//     un usado a nafta o gasoil paga 4,5 % del valor de mercado, entero.
//   * Los valores en dólares se pasan a pesos con el dólar que fija el propio texto ordenado
//     (art. 8), no con el de hoy.
//   * Hay un piso: ningún modelo 1992 o posterior paga menos que la banda 1986-1991, y los
//     modelos anteriores pagan un monto fijo por tramo de año, sin alícuota.
//
// LAS MOTOS: en 2027 las usadas mantienen el importe 2026. Para ese ejercicio anterior se
// conserva la estimación histórica; donde no hay fórmula se devuelve un motivo, no un importe.
import { PATENTE_2026 } from './carAdvisorFigures'
import type { FaqItem } from './faqAnswers'
import { SUCIVE_2027 } from './sucive2027'

export const PATENTE_CALCULATOR_PATH = '/calculadora-de-patente-uruguay'
/** El ejercicio del texto ordenado cuyas alícuotas, piso y dólar se aplican. */
export const PATENTE_EXERCISE = 2026

// Las reglas históricas de 2026 se conservan para los tasadores que no pasan un ejercicio.
export const PATENTE_2027 = Object.freeze({
  ...SUCIVE_2027,
  source: 'Congreso de Intendentes — Texto Ordenado del SUCIVE 2027 (Circular DAV 206/26)',
  electricNew: Object.freeze({
    lowRate: 0.03,
    lowBelowUsd: 19_000,
    midRate: 0.04,
    midFromUsd: 19_001,
    midUpToUsd: 25_000,
    agreedHighFromUsd: 25_001,
    highRate: 0.05,
  }),
})

export type ElectricRegistrationPeriod = '2026' | 'hasta-2025'

export type PatenteExercise = 2026 | 2027
/** Cuotas del año: bimestrales, en los meses impares. */
export const PATENTE_INSTALMENTS = 6
/** Desde esta cilindrada una moto tributa por alícuota. */
export const PATENTE_MOTO_RATE_FROM_CC = 500
/** Una moto usada sólo tiene alícuota si se empadronó en los dos años anteriores al ejercicio. */
export const PATENTE_MOTO_RATE_FROM_YEAR = PATENTE_EXERCISE - 2

export type PatenteVehicleKind =
  'auto-usado' | 'auto-0km' | 'electrico-usado' | 'electrico-0km' | 'moto-usada' | 'moto-0km'

export interface PatenteKindRule {
  kind: PatenteVehicleKind
  label: string
  rate: number
  /** La alícuota se aplica sobre el valor de mercado SIN IVA. */
  withoutIva: boolean
  moto: boolean
  zeroKm: boolean
}

export const PATENTE_KINDS: readonly PatenteKindRule[] = Object.freeze([
  {
    kind: 'auto-usado',
    label: 'Auto o camioneta usado',
    rate: PATENTE_2026.usedRate,
    withoutIva: false,
    moto: false,
    zeroKm: false,
  },
  {
    kind: 'auto-0km',
    label: 'Auto o camioneta 0 km',
    rate: PATENTE_2026.newRate,
    withoutIva: true,
    moto: false,
    zeroKm: true,
  },
  {
    kind: 'electrico-usado',
    label: 'Eléctrico usado',
    rate: PATENTE_2026.electricUsedRate,
    withoutIva: true,
    moto: false,
    zeroKm: false,
  },
  {
    kind: 'electrico-0km',
    label: 'Eléctrico 0 km',
    rate: PATENTE_2026.electricNewRate,
    withoutIva: true,
    moto: false,
    zeroKm: true,
  },
  {
    kind: 'moto-usada',
    label: 'Moto usada',
    rate: PATENTE_2026.usedRate,
    withoutIva: false,
    moto: true,
    zeroKm: false,
  },
  {
    kind: 'moto-0km',
    label: 'Moto 0 km',
    rate: PATENTE_2026.newRate,
    withoutIva: true,
    moto: true,
    zeroKm: true,
  },
])

export const patenteKindRule = (kind: PatenteVehicleKind): PatenteKindRule =>
  PATENTE_KINDS.find(rule => rule.kind === kind) ?? PATENTE_KINDS[0]!

export interface PatenteInput {
  kind: PatenteVehicleKind
  /** Sin ejercicio explícito, mantiene el cálculo histórico 2026. */
  exercise?: PatenteExercise
  /** En pesos. En un eléctrico usado 2027 es la base legal ya determinada, no el precio actual. */
  valueUyu: number
  /** Sólo eléctricos usados en 2027: no se deduce del año del modelo. */
  electricRegistration?: ElectricRegistrationPeriod | null
  /** Año del modelo; null se trata como un modelo 1992 o posterior. */
  modelYear: number | null
  /** Sólo motos. */
  displacement?: number | null
}

/** Por qué no hay número. */
export type PatenteMiss =
  /** Moto de menos de 500 cc: el importe lo fija la intendencia o arrastra del año anterior. */
  | 'moto-menor'
  /** Moto usada de 500 cc o más empadronada antes de los dos últimos años: arrastra por IPC. */
  | 'moto-arrastre'
  /** Moto sin cilindrada: no se puede saber de qué lado de los 500 cc cae. */
  | 'moto-sin-cilindrada'
  | 'sin-valor'
  | 'electrico-sin-empadronamiento'
  | 'electrico-franja-no-confirmada'
  | 'moto-importe-2026'

export interface PatenteAmounts {
  /** La patente del año, antes de bonificaciones. */
  annualUyu: number
  /** Una de las seis cuotas, sin bonificación. */
  instalmentUyu: number
  /** La cuota pagada dentro de su plazo (10 % menos). */
  instalmentOnTimeUyu: number
  /** Las seis cuotas pagadas en fecha. */
  yearOnTimeUyu: number
  /** El año entero con la primera cuota (20 % menos). */
  yearUpfrontUyu: number
  /** Lo que ahorra el pago contado contra las seis cuotas en fecha. */
  upfrontSavingUyu: number
}

export interface PatenteResult extends PatenteAmounts {
  /** De dónde sale el importe: la alícuota, el piso del sistema o una banda fija por año. */
  basis: 'alicuota' | 'piso' | 'banda'
  rate: number
  /** Sobre cuánto se aplicó la alícuota (el valor, o el valor sin IVA). */
  taxableUyu: number
  withoutIva: boolean
  /** El piso del ejercicio, para decirlo cuando manda. */
  floorUyu: number
}

const round2 = (value: number): number => Math.round(value * 100) / 100

/** Cuotas, bonificaciones y ahorro a partir del importe anual. Las dos bonificaciones no se suman. */
export function patenteAmounts(
  annualUyu: number,
  exercise: PatenteExercise = 2026
): PatenteAmounts {
  const instalment = annualUyu / PATENTE_INSTALMENTS
  const bonusOnTime = exercise === 2027 ? PATENTE_2027.onTimeBonus : PATENTE_2026.onTimeBonus
  const bonusUpfront = exercise === 2027 ? PATENTE_2027.upfrontBonus : PATENTE_2026.payYearBonus
  const onTime = instalment * (1 - bonusOnTime)
  const upfront = annualUyu * (1 - bonusUpfront)
  return {
    annualUyu: round2(annualUyu),
    instalmentUyu: round2(instalment),
    instalmentOnTimeUyu: round2(onTime),
    yearOnTimeUyu: round2(onTime * PATENTE_INSTALMENTS),
    yearUpfrontUyu: round2(upfront),
    upfrontSavingUyu: round2(onTime * PATENTE_INSTALMENTS - upfront),
  }
}

/** Importes digitados o pegados en formato es-UY; no borra separadores ambiguos. */
export function parsePatenteAmount(raw: string): number | null {
  const value = raw.trim()
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(value)) return null
  const amount = Number(value.replace(/\./g, '').replace(',', '.'))
  return Number.isSafeInteger(Math.round(amount * 100)) ? amount : null
}

/** Un valor en dólares pasado a pesos con el dólar del texto ordenado (art. 8), no el de hoy. */
export const patenteValueFromUsd = (valueUsd: number, exercise: PatenteExercise = 2026): number =>
  Math.max(0, valueUsd) * (exercise === 2027 ? PATENTE_2027.usdUyu : PATENTE_2026.usdUyu)

/** Por qué una moto no tiene fórmula, o null si la tiene. */
export function patenteMotoMiss(
  kind: PatenteVehicleKind,
  displacement: number | null | undefined,
  modelYear: number | null
): PatenteMiss | null {
  if (!patenteKindRule(kind).moto) return null
  if (!displacement || displacement <= 0) return 'moto-sin-cilindrada'
  if (displacement < PATENTE_MOTO_RATE_FROM_CC) return 'moto-menor'
  if (kind === 'moto-usada' && (modelYear === null || modelYear < PATENTE_MOTO_RATE_FROM_YEAR))
    return 'moto-arrastre'
  return null
}

/**
 * Sólo estima en las franjas donde coinciden el Texto Ordenado y la resolución 155/26.
 * No inventa un criterio de redondeo en las diferencias entre ambos textos.
 */
export function patenteElectricNewRate2027(valueWithoutIvaUsd: number): number | null {
  const bands = PATENTE_2027.electricNew
  const value = round2(valueWithoutIvaUsd)
  if (value < bands.lowBelowUsd) return bands.lowRate
  if (value >= bands.midFromUsd && value <= bands.midUpToUsd) return bands.midRate
  if (value >= bands.agreedHighFromUsd) return bands.highRate
  return null
}

export function calculatePatente(
  input: PatenteInput
): { result: PatenteResult; miss: null } | { result: null; miss: PatenteMiss } {
  const rule = patenteKindRule(input.kind)
  const is2027 = input.exercise === 2027
  const usedEv2027 = is2027 && input.kind === 'electrico-usado'
  if (usedEv2027 && !input.electricRegistration)
    return { result: null, miss: 'electrico-sin-empadronamiento' }
  if (is2027 && input.kind === 'moto-usada') return { result: null, miss: 'moto-importe-2026' }
  const motoMiss = patenteMotoMiss(input.kind, input.displacement, input.modelYear)
  if (motoMiss) return { result: null, miss: motoMiss }

  // Las bandas fijas por año de modelo mandan sobre cualquier valor: un auto de 1984 paga su banda
  // aunque esté restaurado y valga una fortuna. Son de la categoría A (autos y camionetas).
  const band =
    !rule.moto && input.modelYear !== null
      ? PATENTE_2026.bands.find(item => input.modelYear! <= item.to)
      : undefined
  if (band) {
    return {
      result: {
        ...patenteAmounts(band.amount, input.exercise),
        basis: 'banda',
        rate: 0,
        taxableUyu: 0,
        withoutIva: false,
        floorUyu: PATENTE_2026.floorUyu,
      },
      miss: null,
    }
  }
  if (!(input.valueUyu > 0)) return { result: null, miss: 'sin-valor' }
  // El usado 2027 recibe la base legal ya informada. No se le descuenta IVA otra vez.
  const taxable =
    rule.withoutIva && !usedEv2027 ? input.valueUyu / (1 + PATENTE_2026.ivaRate) : input.valueUyu
  let rate: number | null = rule.rate
  if (usedEv2027) {
    rate =
      input.electricRegistration === '2026'
        ? PATENTE_2027.electricRegistered2026Rate
        : PATENTE_2027.electricRegisteredThrough2025Rate
  } else if (is2027 && input.kind === 'electrico-0km') {
    rate = patenteElectricNewRate2027(taxable / PATENTE_2027.usdUyu)
  }
  if (rate === null) return { result: null, miss: 'electrico-franja-no-confirmada' }
  const tax = taxable * rate
  // El piso es de los autos: «ningún vehículo modelo 1992 o posterior tributa menos que la banda
  // 1986-1991». A una moto no se le aplica acá: sus mínimos los fija cada intendencia.
  const floored = !rule.moto && tax < PATENTE_2026.floorUyu
  return {
    result: {
      ...patenteAmounts(floored ? PATENTE_2026.floorUyu : tax, input.exercise),
      basis: floored ? 'piso' : 'alicuota',
      rate,
      taxableUyu: round2(taxable),
      withoutIva: usedEv2027 ? input.electricRegistration === '2026' : rule.withoutIva,
      floorUyu: PATENTE_2026.floorUyu,
    },
    miss: null,
  }
}

export const PATENTE_MISS_TEXT: Record<PatenteMiss, string> = {
  'electrico-sin-empadronamiento':
    'Elegí cuándo se empadronó el eléctrico. No es lo mismo que el año del modelo.',
  'electrico-franja-no-confirmada':
    'Las fuentes oficiales no coinciden en este límite de valor. Para este caso, consultá el importe oficial.',
  'moto-importe-2026':
    'Las motos usadas mantienen en 2027 el importe que les correspondió en 2026.',
  'moto-menor':
    'Las motos de menos de 500 cc no tienen una alícuota nacional: la de una 0 km la fija la intendencia donde se empadrona, y la de una usada es el importe del año anterior ajustado por IPC. No hay fórmula que aplicar: el monto se consulta con la matrícula.',
  'moto-arrastre':
    'Una moto usada de 500 cc o más sólo paga por alícuota si se empadronó en los dos últimos años. Las anteriores arrastran el importe del año pasado ajustado por IPC: el monto se consulta con la matrícula.',
  'moto-sin-cilindrada':
    'Sin la cilindrada no se puede saber si la moto paga por alícuota (desde 500 cc) o arrastra su importe (hasta 499 cc).',
  'sin-valor': 'Falta el valor del vehículo.',
}

/** Lo mismo en una línea, para un renglón de tabla: el motivo largo va en la calculadora. */
export const PATENTE_MISS_SHORT: Record<PatenteMiss, string> = {
  'electrico-sin-empadronamiento': 'Falta el período de empadronamiento del eléctrico',
  'electrico-franja-no-confirmada': 'Límite sin confirmar: consultá SUCIVE',
  'moto-importe-2026': 'Mantiene el importe de 2026: consultá SUCIVE',
  'moto-menor': 'Hasta 499 cc no hay fórmula nacional: se consulta con la matrícula',
  'moto-arrastre':
    'Empadronada hace más de dos años: arrastra el importe anterior, se consulta con la matrícula',
  'moto-sin-cilindrada': 'Sin la cilindrada no se sabe si tiene fórmula',
  'sin-valor': 'Falta el valor del vehículo',
}

/** Los valores de la tabla «patente según el valor del auto», en dólares. */
export const PATENTE_TABLE_VALUES_USD: readonly number[] = Object.freeze([
  5_000, 8_000, 10_000, 12_000, 15_000, 20_000, 25_000, 30_000, 40_000, 60_000,
])

/**
 * Motos de hasta 499 cc en MONTEVIDEO: el ficto anual de las empadronadas 0 km desde el 1/1/2024
 * (art. 410.10 del TOTID, decreto 38.513 de la Junta Departamental, 29/12/2023). Son los valores de
 * 2024: la norma los actualiza cada año por IPC más un 5 %, y la Intendencia no publica la tabla
 * actualizada, así que se muestran como referencia con su año y NO entran en ningún cálculo. Las
 * otras 18 intendencias fijan los suyos y no los encontramos publicados.
 */
export const PATENTE_MOTO_MONTEVIDEO = Object.freeze({
  year: 2024,
  source: 'Intendencia de Montevideo — TOTID, art. 410.10 (decreto 38.513)',
  sourceUrl: 'https://normativa.montevideo.gub.uy/articulos/85278',
  rows: Object.freeze([
    { cc: 'Hasta 50 cc', amount: 1_639 },
    { cc: '51 a 100 cc', amount: 2_048 },
    { cc: '101 a 150 cc', amount: 2_868 },
    { cc: '151 a 200 cc', amount: 5_122 },
    { cc: '201 a 250 cc', amount: 8_195 },
    { cc: '251 a 500 cc', amount: 11_882 },
  ]),
})

/** Las opciones del selector: el tipo de vehículo y, donde cambia algo, el ejercicio. */
export interface PatenteChoice {
  id: string
  label: string
  kind: PatenteVehicleKind
  exercise: PatenteExercise
}

export const PATENTE_CHOICES: readonly PatenteChoice[] = Object.freeze([
  { id: 'auto-usado', label: 'Auto o camioneta usado', kind: 'auto-usado', exercise: 2027 },
  { id: 'auto-0km', label: 'Auto o camioneta 0 km', kind: 'auto-0km', exercise: 2027 },
  { id: 'electrico-usado', label: 'Eléctrico usado', kind: 'electrico-usado', exercise: 2027 },
  {
    id: 'electrico-0km-2027',
    label: 'Eléctrico 0 km (empadronado en 2027)',
    kind: 'electrico-0km',
    exercise: 2027,
  },
  { id: 'moto-usada', label: 'Moto usada', kind: 'moto-usada', exercise: 2027 },
  { id: 'moto-0km', label: 'Moto 0 km', kind: 'moto-0km', exercise: 2027 },
])

/**
 * Las preguntas de la página, en texto plano (van también al FAQPage). Las cifras vienen del
 * Texto Ordenado 2027: si cambian, cambian acá y en los datos del ejercicio.
 */
export const PATENTE_CALCULATOR_FAQ: readonly FaqItem[] = Object.freeze([
  {
    id: 'patente-2027',
    question: '¿Cuánto se paga de patente en 2027?',
    answer:
      'Lo mismo que en 2026 si el vehículo es a nafta o gasoil: el Congreso de Intendentes resolvió el 15 de noviembre de 2026 mantener el valor de la patente 2026 para todas las categorías con motor a combustión, sin ajustes. Lo que cambia es la patente de los eléctricos 0 km, que pasa a depender del valor: 3%, 4% o 5% según el valor de mercado sin IVA. En los límites donde difieren las fuentes oficiales, consultá el importe en SUCIVE.',
  },
  {
    id: 'patente-electrico-usado',
    question: '¿Cuánto paga un eléctrico usado en 2027?',
    answer:
      'Si se empadronó en 2026, paga 3% del valor de compra como 0 km sin IVA. Si se empadronó hasta 2025, paga 2,25% del valor de mercado vigente al 30 de setiembre de 2025. Importa el empadronamiento, no el año del modelo.',
  },
  {
    id: 'patente-formula',
    question: '¿Cómo se calcula la patente de un auto usado?',
    answer:
      'Es el 4,5 % del valor de mercado que el SUCIVE le asigna al vehículo (el aforo), pasado a pesos con el dólar del Texto Ordenado: $ 41,826 para 2027. Ningún modelo 1992 o posterior paga menos de $ 8.770,10 por año, y los modelos de 1991 o anteriores pagan un monto fijo según su año. Un 0 km paga 5 %, pero sobre el valor sin IVA.',
  },
  {
    id: 'patente-contado',
    question: '¿Cuánto se ahorra pagando la patente al contado?',
    answer:
      'Pagar el año entero con la primera cuota tiene 20 % de bonificación; pagar cada una de las seis cuotas dentro de su plazo, 10 %. No se suman. Contra las cuotas pagadas en fecha, el contado ahorra un 10 % del importe anual. El pago contado tiene que hacerse en un solo acto.',
  },
  {
    id: 'patente-vencimientos',
    question: '¿Cuándo vence cada cuota de la patente?',
    answer:
      'Al 10 de diciembre de 2026 no encontramos publicado el calendario oficial de vencimientos de 2027. Como referencia, en 2026 fueron seis cuotas bimestrales de enero a noviembre. Consultá las fechas de tu vehículo en SUCIVE.',
  },
  {
    id: 'patente-diferencia',
    question: '¿Por qué mi patente no coincide con lo que da la calculadora?',
    answer:
      'Porque la fórmula es pública pero el valor sobre el que se aplica no: el aforo de cada vehículo lo fija el SUCIVE una vez por año y sólo se consulta con la matrícula y el padrón. Si no lo sabés, la calculadora usa lo que se pide hoy por ese modelo en los avisos, que puede quedar arriba o abajo del aforo. Para 2027, además, el aforo de los usados a combustión quedó congelado en los valores de 2026.',
  },
  {
    id: 'patente-minimo-0km',
    question: '¿La estimación incluye la patente mínima para un 0 km?',
    answer:
      'No incluye el mínimo por marca y modelo: para un auto o camioneta 0 km, la patente 2027 no puede quedar por debajo de la que le correspondió en 2026 a un 0 km de la misma marca y modelo. El artículo 2.3 fija ese mismo mínimo para motos 0 km de más de 500 cc. Confirmá el importe oficial en SUCIVE con matrícula y padrón.',
  },
  {
    id: 'patente-moto',
    question: '¿Cuánto paga de patente una moto?',
    answer:
      'En 2027, las usadas mantienen lo que les correspondió en 2026. Una moto 0 km desde 500 cc paga 5% del valor de mercado sin IVA; hasta 499 cc el monto inicial lo determina la intendencia. Consultá el importe con matrícula y padrón.',
  },
])
