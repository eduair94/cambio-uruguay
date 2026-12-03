import { dateLocale } from './format'

/**
 * Lo que comparten las tarjetas de inmuebles (alquileres, ventas y oportunidades), que dibuja
 * `components/property/Card.vue`.
 */

/** Una marca de la tarjeta: «bajó de precio», «dueño directo», «comparación exploratoria». */
export interface PropertyCardMark {
  id: string
  text: string
  icon?: string
  /** `good` y `warn` llevan color además del texto; el resto, la tinta de siempre. */
  tone?: 'good' | 'warn'
  /** La aclaración larga, al pasar el mouse. */
  note?: string
  testid?: string
}

/** «3/12»: el día de la lectura, en la hora de Uruguay. Vacío si la fecha no sirve. */
export function propertyCardDay(value: string | null | undefined, locale = 'es'): string {
  if (!value || !Number.isFinite(Date.parse(value))) return ''
  return new Intl.DateTimeFormat(dateLocale(locale), {
    day: 'numeric',
    month: 'numeric',
    timeZone: /^\d{4}-\d{2}-\d{2}$/.test(value) ? 'UTC' : 'America/Montevideo',
  }).format(new Date(value))
}

/** «Pocitos · Montevideo»: sin vacíos ni el mismo nombre dos veces. */
export function propertyCardPlace(...parts: Array<string | null | undefined>): string {
  return [...new Set(parts.filter(Boolean))].join(' · ')
}
