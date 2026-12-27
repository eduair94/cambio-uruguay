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
// LAS MOTOS: sólo tienen alícuota las de 500 cc o más, y sólo las 0 km o las usadas empadronadas
// en los dos últimos años. Todas las demás —o sea, casi todas las motos usadas del país— arrastran
// el importe del año anterior (en 2027, sin ajuste): no hay fórmula que aplicar y `calculatePatente`
// devuelve null con el motivo, en vez de inventar un porcentaje.
import { PATENTE_2026 } from './carAdvisorFigures'
import type { FaqItem } from './faqAnswers'

export const PATENTE_CALCULATOR_PATH = '/calculadora-de-patente-uruguay'
/** El ejercicio del texto ordenado cuyas alícuotas, piso y dólar se aplican. */
export const PATENTE_EXERCISE = 2026

/**
 * LA PATENTE 2027, que es la que se empieza a pagar en enero. El Congreso de Intendentes la resolvió
 * el 15/11/2026 y el comunicado entero son tres frases: los vehículos con motor a combustión
 * «mantienen el valor de la patente 2026 para todas las categorías, sin ajustes» (no se actualizó la
 * tabla de aforos ni se aplicó IPC), y los eléctricos 0 km dejan de tener una sola alícuota: 3 % si
 * el valor de mercado sin IVA es menor a US$ 19.000, 4 % hasta US$ 25.000 y 5 % por encima, como
 * transición hacia 2028.
 *
 * El Texto Ordenado 2027 (Circular DAV 206/2026, 9/12/2026) completó lo que faltaba:
 *   art. 8: el dólar del ejercicio es el mismo de 2026, $ 41,826;
 *   art. 2.1: un eléctrico empadronado en 2026 paga 3 % de lo que valía 0 km sin IVA al
 *     comprarlo (lo mismo que en 2026), y uno empadronado hasta 2025, 2,25 % del valor vigente al
 *     30/09/2025. Ahí no repite el «sin IVA»; la calculadora lo sigue descontando, como en 2026, y
 *     la página lo dice al lado del número.
 * Lo que al 25/12/2026 sigue sin publicarse es el día exacto de cada vencimiento. El borde de la
 * franja: 3 % es «inferior a 19.000» y el 4 % llega hasta 25.000 inclusive.
 */
export const PATENTE_2027 = Object.freeze({
  decidedOn: '2026-11-15',
  checkedOn: '2026-12-25',
  source: 'Congreso de Intendentes — comunicado «Patente 2027», sesión extraordinaria del plenario',
  sourceUrl:
    'https://www.gub.uy/congreso-intendentes/comunicacion/noticias/congreso-intendentes-resolvio-valor-patente-rodados-2027',
  orderedText: 'Texto Ordenado del SUCIVE 2027 (Circular DAV 206/2026)',
  orderedTextUrl:
    'https://www.gub.uy/congreso-intendentes/institucional/informacion-gestion/informacion-publica/nota-circular-20626',
  /** Eléctricos 0 km: alícuota según el valor de mercado sin IVA, en dólares. */
  electricNew: Object.freeze({
    lowRate: 0.03,
    lowBelowUsd: 19_000,
    midRate: 0.04,
    midUpToUsd: 25_000,
    highRate: 0.05,
  }),
})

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
  /** 2027 sólo cambia la alícuota de los eléctricos 0 km; por defecto, el texto ordenado vigente. */
  exercise?: PatenteExercise
  /** Valor de mercado (aforo) en pesos, con IVA. */
  valueUyu: number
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
  /** Moto usada de 500 cc o más sin el año: de él depende si hay alícuota. */
  | 'moto-sin-anio'
  | 'sin-valor'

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
export function patenteAmounts(annualUyu: number): PatenteAmounts {
  const instalment = annualUyu / PATENTE_INSTALMENTS
  const onTime = instalment * (1 - PATENTE_2026.onTimeBonus)
  const upfront = annualUyu * (1 - PATENTE_2026.payYearBonus)
  return {
    annualUyu: round2(annualUyu),
    instalmentUyu: round2(instalment),
    instalmentOnTimeUyu: round2(onTime),
    yearOnTimeUyu: round2(onTime * PATENTE_INSTALMENTS),
    yearUpfrontUyu: round2(upfront),
    upfrontSavingUyu: round2(onTime * PATENTE_INSTALMENTS - upfront),
  }
}

/** Un valor en dólares pasado a pesos con el dólar del texto ordenado (art. 8), no el de hoy. */
export const patenteValueFromUsd = (valueUsd: number): number =>
  Math.max(0, valueUsd) * PATENTE_2026.usdUyu

/** Por qué una moto no tiene fórmula, o null si la tiene. */
export function patenteMotoMiss(
  kind: PatenteVehicleKind,
  displacement: number | null | undefined,
  modelYear: number | null
): PatenteMiss | null {
  if (!patenteKindRule(kind).moto) return null
  if (!displacement || displacement <= 0) return 'moto-sin-cilindrada'
  if (displacement < PATENTE_MOTO_RATE_FROM_CC) return 'moto-menor'
  if (kind === 'moto-usada' && modelYear === null) return 'moto-sin-anio'
  if (kind === 'moto-usada' && modelYear! < PATENTE_MOTO_RATE_FROM_YEAR) return 'moto-arrastre'
  return null
}

/** La alícuota 2027 de un eléctrico 0 km según su valor de mercado sin IVA, en dólares. */
export function patenteElectricNewRate2027(valueWithoutIvaUsd: number): number {
  const bands = PATENTE_2027.electricNew
  if (valueWithoutIvaUsd < bands.lowBelowUsd) return bands.lowRate
  return valueWithoutIvaUsd <= bands.midUpToUsd ? bands.midRate : bands.highRate
}

export function calculatePatente(
  input: PatenteInput
): { result: PatenteResult; miss: null } | { result: null; miss: PatenteMiss } {
  const rule = patenteKindRule(
    // Art. 2.3 b) del texto 2027: una moto de 500 cc o más empadronada en 2024–2026 paga lo mismo
    // que en 2026, y la que se empadronó 0 km en 2026 pagó 5 % sin IVA, no el 4,5 % de una usada.
    input.kind === 'moto-usada' && (input.modelYear ?? 0) >= PATENTE_EXERCISE
      ? 'moto-0km'
      : input.kind
  )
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
        ...patenteAmounts(band.amount),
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
  const taxable = rule.withoutIva ? input.valueUyu / (1 + PATENTE_2026.ivaRate) : input.valueUyu
  const rate =
    input.exercise === 2027 && input.kind === 'electrico-0km'
      ? patenteElectricNewRate2027(taxable / PATENTE_2026.usdUyu)
      : rule.rate
  const tax = taxable * rate
  // El piso es de los autos: «ningún vehículo modelo 1992 o posterior tributa menos que la banda
  // 1986-1991». A una moto no se le aplica acá: sus mínimos los fija cada intendencia.
  const floored = !rule.moto && tax < PATENTE_2026.floorUyu
  return {
    result: {
      ...patenteAmounts(floored ? PATENTE_2026.floorUyu : tax),
      basis: floored ? 'piso' : 'alicuota',
      rate,
      taxableUyu: round2(taxable),
      withoutIva: rule.withoutIva,
      floorUyu: PATENTE_2026.floorUyu,
    },
    miss: null,
  }
}

export const PATENTE_MISS_TEXT: Record<PatenteMiss, string> = {
  'moto-menor':
    'Las motos de menos de 500 cc no tienen una alícuota nacional: la de una 0 km la fija la intendencia donde se empadrona, y la de una usada arrastra el importe del año anterior (en 2027, el mismo de 2026). No hay fórmula que aplicar: el monto se consulta con la matrícula.',
  'moto-arrastre':
    'Una moto usada de 500 cc o más sólo paga por alícuota si se empadronó desde 2024. Las anteriores arrastran el importe del año pasado, que en 2027 es el mismo de 2026: el monto se consulta con la matrícula.',
  'moto-sin-cilindrada':
    'Sin la cilindrada no se puede saber si la moto paga por alícuota (desde 500 cc) o arrastra su importe (hasta 499 cc).',
  'moto-sin-anio':
    'Falta el año: una moto de 500 cc o más paga por alícuota sólo si se empadronó desde 2024. Las anteriores arrastran su importe.',
  'sin-valor': 'Falta el valor del vehículo.',
}

/** Lo mismo en una línea, para un renglón de tabla: el motivo largo va en la calculadora. */
export const PATENTE_MISS_SHORT: Record<PatenteMiss, string> = {
  'moto-menor': 'Hasta 499 cc no hay fórmula nacional: se consulta con la matrícula',
  'moto-arrastre':
    'Empadronada hace más de dos años: arrastra el importe anterior, se consulta con la matrícula',
  'moto-sin-cilindrada': 'Sin la cilindrada no se sabe si tiene fórmula',
  'moto-sin-anio': 'Sin el año no se sabe si tiene fórmula',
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
  {
    id: 'electrico-usado',
    label: 'Eléctrico empadronado hasta 2025',
    kind: 'electrico-usado',
    exercise: 2027,
  },
  {
    id: 'electrico-0km-2027',
    label: 'Eléctrico 0 km a empadronar en 2027',
    kind: 'electrico-0km',
    exercise: 2027,
  },
  {
    id: 'electrico-0km-2026',
    label: 'Eléctrico empadronado 0 km en 2026',
    kind: 'electrico-0km',
    exercise: 2026,
  },
  { id: 'moto-usada', label: 'Moto usada', kind: 'moto-usada', exercise: 2027 },
  { id: 'moto-0km', label: 'Moto 0 km', kind: 'moto-0km', exercise: 2027 },
])

/**
 * Las preguntas de la página, en texto plano (van también al FAQPage). Las cifras son las del texto
 * ordenado 2026 y del comunicado de 2027: si cambian, cambian acá y en `PATENTE_2026`/`PATENTE_2027`.
 */
export const PATENTE_CALCULATOR_FAQ: readonly FaqItem[] = Object.freeze([
  {
    id: 'patente-2027',
    question: '¿Cuánto se paga de patente en 2027?',
    answer:
      'Lo mismo que en 2026 si el vehículo es a nafta o gasoil. Lo que cambia es la patente de los eléctricos 0 km, que pasa a depender del valor.\n' +
      'El Congreso de Intendentes resolvió el 15 de noviembre de 2026 mantener el valor de la patente 2026 para todas las categorías con motor a combustión, sin ajustes.\n' +
      'Eléctricos 0 km, según su valor sin IVA:\n' +
      '- Menos de US$ 19.000: 3 %.\n' +
      '- Hasta US$ 25.000: 4 %.\n' +
      '- Más de US$ 25.000: 5 %.\n' +
      'Un eléctrico empadronado en 2026 paga 3 % de lo que valía 0 km sin IVA cuando se compró, y uno empadronado hasta 2025, 2,25 %.',
  },
  {
    id: 'patente-formula',
    question: '¿Cómo se calcula la patente de un auto usado?',
    answer:
      'Es el 4,5 % del valor de mercado que el SUCIVE le asigna al vehículo (el aforo), pasado a pesos con el dólar que fija el propio texto ordenado: $ 41,826, el mismo para 2026 y 2027. Ningún modelo 1992 o posterior paga menos de $ 8.770,10 por año, y los modelos de 1991 o anteriores pagan un monto fijo según su año. Un 0 km paga 5 %, pero sobre el valor sin IVA.',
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
      'Son seis cuotas bimestrales que vencen el día 20 de los meses impares: enero, marzo, mayo, julio, setiembre y noviembre. Si el 20 cae sábado, domingo o feriado, no hay multas ni recargos hasta pasado el primer día hábil. El calendario de 2027, con el día de cada cuota, todavía no estaba publicado al 25 de diciembre de 2026; los meses son los mismos.',
  },
  {
    id: 'patente-diferencia',
    question: '¿Por qué mi patente no coincide con lo que da la calculadora?',
    answer:
      'Porque la fórmula es pública pero el valor sobre el que se aplica no: el aforo de cada vehículo lo fija el SUCIVE una vez por año y sólo se consulta con la matrícula y el padrón. Si no lo sabés, la calculadora usa lo que se pide hoy por ese modelo en los avisos, que puede quedar arriba o abajo del aforo. Para 2027, además, el aforo quedó congelado en los valores de 2026.',
  },
  {
    id: 'patente-moto',
    question: '¿Cuánto paga de patente una moto?',
    answer:
      'Desde 500 cc, una moto 0 km paga 5 % de su valor de mercado sin IVA y una usada empadronada en 2024 o 2025, 4,5 %. Las que ya estaban empadronadas pagan en 2027 lo mismo que en 2026. Hasta 499 cc no hay una fórmula nacional: la de una 0 km la fija la intendencia donde se empadrona y la de una usada arrastra el importe del año anterior. Para esas motos el monto se consulta con la matrícula.',
  },
])
