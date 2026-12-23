/**
 * El Coeficiente de Reajuste de Alquileres (CRA) que el Poder Ejecutivo publica todos los meses.
 *
 * POR QUÉ ESTA PÁGINA EXISTE. El reajuste anual del alquiler no es un porcentaje que el propietario
 * elige: el art. 15 del Decreto-Ley 14.219 manda multiplicar el alquiler por la MENOR de dos
 * variaciones de doce meses —la del Índice de Precios del Consumo y la de la Unidad Reajustable de
 * Alquileres— y obliga al Poder Ejecutivo a publicar los valores y el coeficiente en el Diario
 * Oficial. Ese coeficiente sale en un decreto por mes, cada uno con su número, y nadie publica la
 * serie en un lugar donde se pueda leer: hay que ir decreto por decreto.
 *
 * NINGUNA CIFRA DE ACÁ SE CALCULA. Cada fila es el art. 4 de su propio decreto, leído en
 * impo.com.uy, con la URL al lado; las que salen después vienen de la tabla de IMPO. El coeficiente NO se deriva de la UR ni del IPC que el sitio ya
 * publica: la URA es un promedio de tres meses de UR (art. 14) y el coeficiente es el menor de dos
 * cocientes, así que reconstruirlo acá sería inventar un número que el decreto ya dice.
 *
 * Módulo PURO: sin imports de Vue ni de Nuxt, para que `vitest` en entorno node lo cargue.
 */

import { parseAmount } from './conversion'

/** Un mes de la serie: el coeficiente que rige para los alquileres que se actualizan en ese mes. */
export interface RentAdjustmentMonth {
  /** El mes en que se actualiza el alquiler, `YYYY-MM`. */
  readonly month: string
  /** Cómo se nombra ese mes en la página. */
  readonly label: string
  /** El coeficiente del art. 4 del decreto, tal cual lo publica. */
  readonly coefficient: number
  /** El decreto que lo fija, como lo numera IMPO. */
  readonly decree: string
  /** La ficha del decreto en IMPO, que es la fuente de la fila. */
  readonly decreeUrl: string
  /** La fecha de publicación en el Diario Oficial. Falta en los meses que se leen de la tabla. */
  readonly publishedAt?: string
}

/**
 * Los meses con coeficiente publicado, del más nuevo al más viejo, desde enero de 2025.
 *
 * Los 23 decretos se abrieron el 2026-12-23: el coeficiente es el del art. 4 y la fecha, la de
 * «Publicación» de la ficha. Los meses siguientes los suma solo `/api/rent-adjustment`.
 */
export const RENT_ADJUSTMENT_MONTHS: readonly RentAdjustmentMonth[] = [
  {
    month: '2026-11',
    label: 'noviembre de 2026',
    coefficient: 1.0487,
    decree: '299/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/299-2026',
    publishedAt: '2026-12-07',
  },
  {
    month: '2026-10',
    label: 'octubre de 2026',
    coefficient: 1.0468,
    decree: '256/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/256-2026',
    publishedAt: '2026-10-30',
  },
  {
    month: '2026-09',
    label: 'setiembre de 2026',
    coefficient: 1.0455,
    decree: '229/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/229-2026',
    publishedAt: '2026-09-30',
  },
  {
    month: '2026-08',
    label: 'agosto de 2026',
    coefficient: 1.0427,
    decree: '195/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/195-2026',
    publishedAt: '2026-08-27',
  },
  {
    month: '2026-07',
    label: 'julio de 2026',
    coefficient: 1.0425,
    decree: '187/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/187-2026',
    publishedAt: '2026-08-18',
  },
  {
    month: '2026-06',
    label: 'junio de 2026',
    coefficient: 1.0377,
    decree: '139/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/139-2026',
    publishedAt: '2026-07-09',
  },
  {
    month: '2026-05',
    label: 'mayo de 2026',
    coefficient: 1.0316,
    decree: '108/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/108-2026',
    publishedAt: '2026-06-04',
  },
  {
    month: '2026-04',
    label: 'abril de 2026',
    coefficient: 1.0294,
    decree: '91/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/91-2026',
    publishedAt: '2026-05-13',
  },
  {
    month: '2026-03',
    label: 'marzo de 2026',
    coefficient: 1.0311,
    decree: '71/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/71-2026',
    publishedAt: '2026-04-14',
  },
  {
    month: '2026-02',
    label: 'febrero de 2026',
    coefficient: 1.0346,
    decree: '52/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/52-2026',
    publishedAt: '2026-03-26',
  },
  {
    month: '2026-01',
    label: 'enero de 2026',
    coefficient: 1.0365,
    decree: '23/026',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/23-2026',
    publishedAt: '2026-02-05',
  },
  {
    month: '2025-12',
    label: 'diciembre de 2025',
    coefficient: 1.0409,
    decree: '299/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/299-2025',
    publishedAt: '2026-01-07',
  },
  {
    month: '2025-11',
    label: 'noviembre de 2025',
    coefficient: 1.0432,
    decree: '268/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/268-2025',
    publishedAt: '2025-12-08',
  },
  {
    month: '2025-10',
    label: 'octubre de 2025',
    coefficient: 1.0425,
    decree: '225/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/225-2025',
    publishedAt: '2025-10-30',
  },
  {
    month: '2025-09',
    label: 'setiembre de 2025',
    coefficient: 1.042,
    decree: '197/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/197-2025',
    publishedAt: '2025-09-30',
  },
  {
    month: '2025-08',
    label: 'agosto de 2025',
    coefficient: 1.0453,
    decree: '168/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/168-2025',
    publishedAt: '2025-08-27',
  },
  {
    month: '2025-07',
    label: 'julio de 2025',
    coefficient: 1.0459,
    decree: '157/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/157-2025',
    publishedAt: '2025-07-30',
  },
  {
    month: '2025-06',
    label: 'junio de 2025',
    coefficient: 1.0505,
    decree: '126/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/126-2025',
    publishedAt: '2025-06-26',
  },
  {
    month: '2025-05',
    label: 'mayo de 2025',
    coefficient: 1.0536,
    decree: '111/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/111-2025',
    publishedAt: '2025-06-02',
  },
  {
    month: '2025-04',
    label: 'abril de 2025',
    coefficient: 1.0567,
    decree: '99/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/99-2025',
    publishedAt: '2025-05-12',
  },
  {
    month: '2025-03',
    label: 'marzo de 2025',
    coefficient: 1.051,
    decree: '82/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/82-2025',
    publishedAt: '2025-03-25',
  },
  {
    month: '2025-02',
    label: 'febrero de 2025',
    coefficient: 1.0505,
    decree: '38/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/38-2025',
    publishedAt: '2025-02-27',
  },
  {
    month: '2025-01',
    label: 'enero de 2025',
    coefficient: 1.0549,
    decree: '9/025',
    decreeUrl: 'https://www.impo.com.uy/bases/decretos/9-2025',
    publishedAt: '2025-01-28',
  },
]

/** El día en que se leyó cada decreto de la serie. Lo imprime la página, nunca `new Date()`. */
export const RENT_ADJUSTMENT_VERIFIED_AT = '2026-12-23'

export const RENT_ADJUSTMENT_PATH = '/coeficiente-de-reajuste-de-alquileres-uruguay'

/** El último mes del catálogo con coeficiente publicado: la serie está ordenada, es el primero. */
export const LATEST_RENT_ADJUSTMENT = RENT_ADJUSTMENT_MONTHS[0]!

/**
 * El aumento que implica un coeficiente, en por ciento y con dos decimales.
 *
 * Dos decimales porque el coeficiente trae cuatro: 1,0468 es 4,68 % exacto, no un redondeo. Se
 * redondea al centésimo de punto para que 1,0294 no imprima «2,9399999999999995 %».
 */
export function rentAdjustmentPercent(coefficient: number): number {
  return Math.round((coefficient - 1) * 10000) / 100
}

/** El por ciento con la coma uruguaya, listo para el texto: `4,68 %`. */
export function formatRentAdjustmentPercent(coefficient: number): string {
  return `${rentAdjustmentPercent(coefficient).toLocaleString('es-UY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} %`
}

/** El coeficiente con la coma uruguaya y sus cuatro decimales: `1,0468`. */
export function formatRentAdjustmentCoefficient(coefficient: number): string {
  return coefficient.toLocaleString('es-UY', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  })
}

/**
 * El alquiler reajustado: el alquiler de hoy por el coeficiente, redondeado al peso.
 *
 * Al peso y no al centésimo porque es lo que se paga, y porque el decreto no dice nada sobre
 * redondeo: publicar centésimos sería precisión inventada. Un monto no positivo devuelve `null`,
 * que es lo que la página dibuja como «falta el alquiler» en vez de un cero.
 */
export function adjustedRent(rent: number, coefficient: number): number | null {
  if (!Number.isFinite(rent) || rent <= 0) return null
  return Math.round(rent * coefficient)
}

/** El mes de la serie con ese `YYYY-MM`, o `null`. */
export function rentAdjustmentFor(
  month: string,
  months: readonly RentAdjustmentMonth[] = RENT_ADJUSTMENT_MONTHS
): RentAdjustmentMonth | null {
  return months.find(entry => entry.month === month) ?? null
}

/** Un mes sin decreto todavía, con el coeficiente que ya publica otra institución. */
export interface PendingRentAdjustment {
  readonly month: string
  readonly label: string
  readonly coefficient: number
  readonly source: string
  readonly sourceUrl: string
  readonly checkedAt: string
}

/**
 * Diciembre de 2026: sin decreto en IMPO al 23/12. La Caja Notarial ya publica 1,0504, que es la
 * variación del IPC a noviembre que informó el INE (5,04 %).
 */
export const PENDING_RENT_ADJUSTMENT: PendingRentAdjustment = {
  month: '2026-12',
  label: 'diciembre de 2026',
  coefficient: 1.0504,
  source: 'Caja Notarial',
  sourceUrl:
    'https://www.cajanotarial.org.uy/innovaportal/v/3481/1/innova.front/indice-de-reajuste-de-alquileres.html',
  checkedAt: '2026-12-23',
}

/** El provisorio, sólo mientras su mes sea el siguiente al último decreto: después se retira solo. */
export function pendingRentAdjustment(
  months: readonly RentAdjustmentMonth[]
): PendingRentAdjustment | null {
  const latest = months[0]
  return latest && nextMonth(latest.month) === PENDING_RENT_ADJUSTMENT.month
    ? PENDING_RENT_ADJUSTMENT
    : null
}

/** `2026-12` → `2027-01`. */
export function nextMonth(month: string): string {
  const [year, number] = month.split('-').map(Number) as [number, number]
  return number === 12 ? `${year + 1}-01` : `${year}-${String(number + 1).padStart(2, '0')}`
}

/** Cuántos coeficientes se publicaron con su mes ya terminado, entre los que tienen fecha. */
export function publishedLate(months: readonly RentAdjustmentMonth[]): {
  late: number
  total: number
} {
  const dated = months.filter(entry => entry.publishedAt)
  return {
    late: dated.filter(entry => entry.publishedAt!.slice(0, 7) > entry.month).length,
    total: dated.length,
  }
}

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'setiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

/** La tabla que IMPO actualiza con cada decreto, en una sola página. */
export const IMPO_VALUES_URL = 'https://www.impo.com.uy/valores'

/**
 * Lee la tabla «UR, URA y CRA» de IMPO: un `<table>` por año y una fila por mes, con el coeficiente
 * en la cuarta celda y su decreto en la quinta. Una fila sin coeficiente o sin decreto se saltea.
 */
export function parseImpoValues(html: string): RentAdjustmentMonth[] {
  const found: RentAdjustmentMonth[] = []
  for (const table of html.split(/<table/i).slice(1)) {
    const year = table.match(/<caption[^>]*>[^<]*?(20\d{2})/i)?.[1]
    if (!year) continue
    for (const row of table.split(/<tr/i).slice(1)) {
      const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map(cell =>
        cell[1]!
          .replace(/<[^>]+>/g, '')
          .replace(/&nbsp;/g, ' ')
          .trim()
      )
      const name = (cells[0] ?? '').toLowerCase().replace('septiembre', 'setiembre')
      const index = MONTH_NAMES.indexOf(name)
      const coefficient = cells[3]?.match(/^(\d),(\d{4})$/)
      const decree = cells[4]?.match(/^(\d{1,3})\/0(\d{2})$/)
      if (index < 0 || !coefficient || !decree) continue
      found.push({
        month: `${year}-${String(index + 1).padStart(2, '0')}`,
        label: `${name} de ${year}`,
        coefficient: Number(`${coefficient[1]}.${coefficient[2]}`),
        decree: decree[0],
        decreeUrl: `https://www.impo.com.uy/bases/decretos/${decree[1]}-20${decree[2]}`,
      })
    }
  }
  return found.sort((a, b) => b.month.localeCompare(a.month))
}

/**
 * El catálogo más los meses que IMPO sumó después. Si la tabla contradice un mes ya leído en su
 * decreto, o el mes nuevo no es el siguiente o no es un reajuste posible, manda el catálogo.
 */
export function mergeRentAdjustments(
  live: readonly RentAdjustmentMonth[],
  catalog: readonly RentAdjustmentMonth[] = RENT_ADJUSTMENT_MONTHS
): readonly RentAdjustmentMonth[] {
  const known = new Map(catalog.map(entry => [entry.month, entry]))
  const overlap = live.filter(entry => known.has(entry.month))
  if (!overlap.length) return catalog
  if (overlap.some(entry => known.get(entry.month)!.coefficient !== entry.coefficient))
    return catalog

  const merged = [...catalog]
  for (const entry of [...live].sort((a, b) => a.month.localeCompare(b.month))) {
    if (entry.month <= merged[0]!.month) continue
    if (entry.month !== nextMonth(merged[0]!.month)) break
    if (entry.coefficient < 0.95 || entry.coefficient > 1.3) break
    merged.unshift(entry)
  }
  return merged
}

/** El título: el mes y el aumento del último decreto. */
export function rentAdjustmentTitle(latest: RentAdjustmentMonth): string {
  return `Reajuste de alquileres: ${latest.label.split(' de ')[0]}, ${formatRentAdjustmentPercent(latest.coefficient)}`
}

/** La descripción: el dato con su decreto y, si falta el del mes siguiente, qué se usa mientras. */
export function rentAdjustmentDescription(months: readonly RentAdjustmentMonth[]): string {
  const latest = months[0]!
  const pending = pendingRentAdjustment(months)
  const head = `Los alquileres de ${latest.label} suben ${formatRentAdjustmentPercent(latest.coefficient)} (${formatRentAdjustmentCoefficient(latest.coefficient)}, Decreto ${latest.decree}).`
  return pending
    ? `${head} ${pending.label.split(' de ')[0]!.replace(/^./, c => c.toUpperCase())}, sin decreto: qué se aplica. Calculadora y ${months.length} meses.`
    : `${head} Calculadora y los últimos ${months.length} meses, con su decreto.`
}

/**
 * El alquiler tal como se escribe: «25.000», «$ 25.000,50», «25 mil», «25000 pesos». Lo que no es un
 * monto en pesos (dólares, un signo menos, letras) devuelve 0, que la página pide de nuevo.
 */
export function parseRentInput(raw: string | number | null | undefined): number {
  const text = String(raw ?? '')
    .toLowerCase()
    .replace(/pesos|uyu|\$\s*u?(?![a-z])/g, ' ')
    .trim()
  const thousands = text.match(/^(\d{1,4}(?:[.,]\d{1,2})?)\s*mil$/)
  if (thousands) return Math.round(parseAmount(thousands[1]) * 1000)
  return /^[\d.,\s]+$/.test(text) ? parseAmount(text) : 0
}
