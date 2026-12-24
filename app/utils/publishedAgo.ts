import { dateLocale, siteTimeZone } from '~/utils/format'

// Hace cuánto se publicó un aviso, como lo dice el portal («Publicado hace una semana»): cuánto lleva
// a la venta sin venderse es un dato para negociar (pedido del dueño, 24/12/2026). Las palabras las
// pone `Intl` en el idioma del lector, así que no hay textos que traducir.

const HOUR = 3_600_000
const DAY = 24 * HOUR

/** El tramo en que se dice cada antigüedad: «hace 11 semanas» dice más que «hace 2 meses». */
const STEPS: ReadonlyArray<{ under: number; unit: Intl.RelativeTimeFormatUnit; size: number }> = [
  { under: DAY, unit: 'hour', size: HOUR },
  { under: 14 * DAY, unit: 'day', size: DAY },
  { under: 13 * 7 * DAY, unit: 'week', size: 7 * DAY },
  { under: 365 * DAY, unit: 'month', size: 30.44 * DAY },
  { under: Infinity, unit: 'year', size: 365.25 * DAY },
]

/** «hace 11 semanas»; null sin fecha, con una que no se entiende o con una futura. */
export function publishedAgo(
  value: string | null | undefined,
  locale = 'es',
  now = Date.now()
): string | null {
  const at = value ? Date.parse(value) : Number.NaN
  // Un reloj adelantado unos minutos no vuelve futuro a un aviso recién publicado.
  if (!Number.isFinite(at) || at > now + HOUR) return null
  const age = Math.max(0, now - at)
  const step = STEPS.find(entry => age < entry.under)!
  const count = Math.max(1, Math.floor(age / step.size))
  return new Intl.RelativeTimeFormat(dateLocale(locale)).format(-count, step.unit)
}

/** «5 oct 2026», el mismo día para el servidor y para el navegador. */
export function publishedDay(value: string | null | undefined, locale = 'es'): string | null {
  const at = value ? Date.parse(value) : Number.NaN
  if (!Number.isFinite(at)) return null
  return new Date(at).toLocaleDateString(dateLocale(locale), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: siteTimeZone(value),
  })
}

/** «hace 11 semanas · 5 oct 2026»: lo que muestran la vista rápida y las fichas. */
export function publishedText(
  value: string | null | undefined,
  locale = 'es',
  now = Date.now()
): string | null {
  const ago = publishedAgo(value, locale, now)
  return ago ? `${ago} · ${publishedDay(value, locale)}` : null
}
